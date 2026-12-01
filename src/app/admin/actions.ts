"use server";

import { and, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { category, post, postTag, revision, tag, type Post } from "@/db/schema";
import { auth } from "@/lib/auth";
import { CONTENT_TAG } from "@/lib/content";
import { slugify } from "@/lib/markdown";
import { getSettingsFresh } from "@/lib/options";
import { can } from "@/lib/roles";
import { analyzeSeo } from "@/lib/seo";
import { requireCap, requireUser, type CurrentUser } from "@/lib/session";

export type FormState = { error?: string; ok?: string; id?: number; score?: number; status?: string } | undefined;

const RESERVED = new Set([
  "admin", "api", "blog", "privacy-policy", "sitemap.xml", "robots.txt", "images", "media", "_next", "feed", "tag",
]);

const imagePath = z
  .string()
  .trim()
  .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Image must be a /images/... path or an https:// URL")
  .transform((v) => v || null);

const postSchema = z.object({
  type: z.enum(["post", "page"]).default("post"),
  title: z.string().trim().min(3, "Title is too short").max(200),
  slug: z.string().trim().max(120).optional().default(""),
  excerpt: z.string().trim().max(400).default(""),
  body: z.string().max(400_000).default(""),
  coverImage: imagePath.default(""),
  coverAlt: z.string().trim().max(200).default(""),
  categoryId: z.coerce.number().int().positive().nullable().catch(null),
  tags: z.string().max(1000).default(""),
  seoTitle: z.string().trim().max(200).default("").transform((v) => v || null),
  seoDescription: z.string().trim().max(400).default("").transform((v) => v || null),
  focusKeyword: z.string().trim().max(120).default("").transform((v) => v || null),
  secondaryKeywords: z.string().trim().max(400).default("").transform((v) => v || null),
  showToc: z.string().optional().transform((v) => v === "on" || v === "true"),
  allowComments: z.string().optional().transform((v) => v === "on" || v === "true"),
  status: z.enum(["draft", "pending", "published"]),
  publishedAt: z.string().trim().optional(),
});

async function slugTaken(slug: string, ignorePostId?: number) {
  if (RESERVED.has(slug)) return true;
  const [p] = await db.select({ id: post.id }).from(post).where(eq(post.slug, slug));
  if (p && p.id !== ignorePostId) return true;
  const [c] = await db.select({ id: category.id }).from(category).where(eq(category.slug, slug));
  return Boolean(c);
}

/** Focus keywords other posts already use, for the "not used before" check. */
export async function usedKeywords(exceptId?: number) {
  const rows = await db
    .select({ k: post.focusKeyword })
    .from(post)
    .where(and(eq(post.type, "post"), ne(post.status, "trash"), exceptId ? ne(post.id, exceptId) : undefined));
  return rows.map((r) => (r.k ?? "").trim().toLowerCase()).filter(Boolean);
}

export async function scorePost(p: Pick<Post, "title" | "seoTitle" | "seoDescription" | "excerpt" | "slug" | "body" | "focusKeyword" | "secondaryKeywords" | "coverImage" | "coverAlt"> & { id?: number }) {
  const settings = await getSettingsFresh();
  return analyzeSeo({ ...p, usedKeywords: await usedKeywords(p.id), siteHost: settings.seo.siteHost }).score;
}

function canEdit(user: CurrentUser, p: Pick<Post, "authorId" | "type">) {
  if (p.type === "page") return can(user.role, "edit_pages");
  return can(user.role, "edit_others_posts") || (can(user.role, "edit_posts") && p.authorId === user.id);
}

async function syncTags(postId: number, names: string) {
  const list = [...new Set(names.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 30);
  const ids: number[] = [];
  for (const name of list) {
    const slug = slugify(name);
    if (!slug) continue;
    const [row] = await db
      .insert(tag)
      .values({ name, slug })
      .onConflictDoUpdate({ target: tag.slug, set: { slug: sql`excluded.slug` } })
      .returning({ id: tag.id });
    ids.push(row.id);
  }
  await db.delete(postTag).where(ids.length ? and(eq(postTag.postId, postId), notInArray(postTag.tagId, ids)) : eq(postTag.postId, postId));
  if (ids.length) await db.insert(postTag).values(ids.map((tagId) => ({ postId, tagId }))).onConflictDoNothing();
}

async function storeRevision(postId: number, p: { title: string; excerpt: string; body: string; seoTitle: string | null; seoDescription: string | null; focusKeyword: string | null }, userId: string) {
  await db.insert(revision).values({ postId, kind: "revision", ...p, authorId: userId });
  await db.delete(revision).where(and(eq(revision.postId, postId), eq(revision.kind, "autosave")));
  // Keep the 30 most recent revisions.
  const old = await db
    .select({ id: revision.id })
    .from(revision)
    .where(and(eq(revision.postId, postId), eq(revision.kind, "revision")))
    .orderBy(desc(revision.createdAt))
    .offset(30);
  if (old.length) await db.delete(revision).where(inArray(revision.id, old.map((r) => r.id)));
}

export async function savePost(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = Number(formData.get("id")) || undefined;
  const parsed = postSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  let existing: Post | undefined;
  if (id) {
    [existing] = await db.select().from(post).where(eq(post.id, id));
    if (!existing) return { error: "That item no longer exists." };
    if (!canEdit(user, existing)) return { error: "Sorry, you are not allowed to edit this item." };
  } else if (d.type === "page" ? !can(user.role, "edit_pages") : !can(user.role, "edit_posts")) {
    return { error: "Sorry, you are not allowed to create this." };
  }
  const type = existing?.type ?? d.type;

  const slug = slugify(d.slug || d.title);
  if (!slug) return { error: "Please give it a URL slug." };
  if (await slugTaken(slug, id)) return { error: `The URL /${slug} is already used. Choose another slug.` };

  let publishedAt: Date | null = d.publishedAt ? new Date(d.publishedAt + (d.publishedAt.length === 16 ? ":00Z" : "")) : null;
  if (publishedAt && Number.isNaN(publishedAt.getTime())) return { error: "Invalid publish date." };

  let status = d.status;
  // Contributors can't publish: their posts go to review.
  if (status === "published" && !can(user.role, type === "page" ? "edit_pages" : "publish_posts")) status = "pending";
  if (status === "published" && !publishedAt) publishedAt = new Date();

  const values = {
    title: d.title,
    slug,
    excerpt: d.excerpt,
    body: d.body,
    coverImage: d.coverImage,
    coverAlt: d.coverAlt,
    categoryId: type === "post" ? d.categoryId : null,
    seoTitle: d.seoTitle,
    seoDescription: d.seoDescription,
    focusKeyword: d.focusKeyword,
    secondaryKeywords: d.secondaryKeywords,
    showToc: d.showToc,
    allowComments: d.allowComments,
    publishedAt,
    updatedAt: new Date(),
  };
  const score = await scorePost({ ...values, id });

  // The SEO gate: blog posts need the minimum score before they go live.
  const settings = await getSettingsFresh();
  let gateError: string | undefined;
  if (type === "post" && status === "published" && settings.seo.enforce && score < settings.seo.minScore) {
    gateError = `SEO score is ${score}/100. Posts need ${settings.seo.minScore} or more to be published. Fix the red checks in the SEO panel.`;
    if (existing?.status === "published") {
      return { error: `Update not published. ${gateError} The live version is unchanged.`, score };
    }
    status = existing?.status === "pending" ? "pending" : "draft";
  }

  let savedId = id;
  if (existing) {
    await db.update(post).set({ ...values, status, seoScore: score }).where(eq(post.id, existing.id));
  } else {
    const [row] = await db
      .insert(post)
      .values({ ...values, type, status, seoScore: score, authorId: user.id })
      .returning({ id: post.id });
    savedId = row.id;
  }
  if (type === "post") await syncTags(savedId!, d.tags);
  await storeRevision(savedId!, values, user.id);
  updateTag(CONTENT_TAG);

  if (gateError) return { error: `Saved as ${status}. ${gateError}`, id: savedId, score, status };
  const scheduled = status === "published" && publishedAt && publishedAt > new Date();
  return {
    ok: status === "published" ? (scheduled ? "Scheduled." : existing?.status === "published" ? "Updated." : "Published.") : status === "pending" ? "Submitted for review." : "Draft saved.",
    id: savedId,
    score,
    status,
  };
}

/** Autosave: stores a single "autosave" copy without touching the live post. */
export async function autosavePost(input: { id: number; title: string; excerpt: string; body: string; seoTitle: string; seoDescription: string; focusKeyword: string }) {
  const user = await requireUser();
  const [p] = await db.select().from(post).where(eq(post.id, input.id));
  if (!p || !canEdit(user, p)) return { ok: false };
  await db.delete(revision).where(and(eq(revision.postId, p.id), eq(revision.kind, "autosave")));
  await db.insert(revision).values({
    postId: p.id,
    kind: "autosave",
    title: input.title.slice(0, 200) || p.title,
    excerpt: input.excerpt.slice(0, 400),
    body: input.body.slice(0, 400_000),
    seoTitle: input.seoTitle || null,
    seoDescription: input.seoDescription || null,
    focusKeyword: input.focusKeyword || null,
    authorId: user.id,
  });
  return { ok: true, at: new Date().toISOString() };
}

export async function restoreRevision(formData: FormData) {
  const user = await requireUser();
  const revId = Number(formData.get("revisionId"));
  const [r] = await db.select().from(revision).where(eq(revision.id, revId));
  if (!r) redirect("/admin");
  const [p] = await db.select().from(post).where(eq(post.id, r.postId));
  if (!p || !canEdit(user, p)) redirect("/admin");
  const values = {
    title: r.title,
    excerpt: r.excerpt,
    body: r.body,
    seoTitle: r.seoTitle,
    seoDescription: r.seoDescription,
    focusKeyword: r.focusKeyword ?? p.focusKeyword,
  };
  const score = await scorePost({ ...p, ...values });
  const settings = await getSettingsFresh();
  const base = p.type === "page" ? "/admin/pages" : "/admin/posts";
  if (p.type === "post" && p.status === "published" && settings.seo.enforce && score < settings.seo.minScore) {
    redirect(`${base}/${p.id}/revisions?error=gate&score=${score}`);
  }
  await db.update(post).set({ ...values, seoScore: score, updatedAt: new Date() }).where(eq(post.id, p.id));
  await storeRevision(p.id, values, user.id);
  updateTag(CONTENT_TAG);
  redirect(`${base}/${p.id}?restored=1`);
}

type Bulk = "trash" | "restore" | "delete" | "draft" | "publish" | "category" | "add_tags" | "remove_tags";

/** Bulk actions from the Posts and Pages list tables. */
export async function bulkPosts(formData: FormData) {
  const user = await requireUser();
  const action = String(formData.get("action") || formData.get("action2") || "") as Bulk;
  const back = String(formData.get("back") || "/admin/posts");
  const ids = formData.getAll("ids").map(Number).filter(Boolean);
  const single = Number(formData.get("id"));
  if (single) ids.push(single);
  if (!ids.length || !action) redirect(back);

  const rows = (await db.select().from(post).where(inArray(post.id, ids))).filter((p) => canEdit(user, p));
  const okIds = rows.map((r) => r.id);
  let note = "";
  if (okIds.length) {
    switch (action) {
      case "trash":
        await db.update(post).set({ status: "trash", updatedAt: new Date() }).where(inArray(post.id, okIds));
        note = `${okIds.length} moved to the Trash.`;
        break;
      case "restore":
      case "draft":
        await db.update(post).set({ status: "draft", updatedAt: new Date() }).where(inArray(post.id, okIds));
        note = action === "restore" ? `${okIds.length} restored from the Trash.` : `${okIds.length} set to draft.`;
        break;
      case "delete":
        await db.delete(post).where(and(inArray(post.id, okIds), eq(post.status, "trash")));
        note = "Permanently deleted.";
        break;
      case "publish": {
        const settings = await getSettingsFresh();
        const allowed = rows.filter(
          (r) =>
            can(user.role, r.type === "page" ? "edit_pages" : "publish_posts") &&
            (r.type === "page" || !settings.seo.enforce || r.seoScore >= settings.seo.minScore),
        );
        const blocked = rows.length - allowed.length;
        if (allowed.length) {
          for (const r of allowed) {
            await db.update(post).set({ status: "published", publishedAt: r.publishedAt ?? new Date(), updatedAt: new Date() }).where(eq(post.id, r.id));
          }
        }
        note = `${allowed.length} published.${blocked ? ` ${blocked} blocked: SEO score below ${settings.seo.minScore}.` : ""}`;
        break;
      }
      case "category": {
        const cat = Number(formData.get("bulkCategory")) || null;
        await db.update(post).set({ categoryId: cat }).where(and(inArray(post.id, okIds), eq(post.type, "post")));
        note = `Category updated on ${okIds.length}.`;
        break;
      }
      case "add_tags":
      case "remove_tags": {
        const names = String(formData.get("bulkTags") || "").split(",").map((t) => t.trim()).filter(Boolean);
        const slugs = names.map(slugify).filter(Boolean);
        if (!slugs.length) break;
        if (action === "add_tags") {
          for (const n of names) {
            await db.insert(tag).values({ name: n, slug: slugify(n) }).onConflictDoNothing();
          }
          const tags = await db.select().from(tag).where(inArray(tag.slug, slugs));
          await db
            .insert(postTag)
            .values(okIds.flatMap((postId) => tags.map((t) => ({ postId, tagId: t.id }))))
            .onConflictDoNothing();
        } else {
          const tags = await db.select().from(tag).where(inArray(tag.slug, slugs));
          if (tags.length) await db.delete(postTag).where(and(inArray(postTag.postId, okIds), inArray(postTag.tagId, tags.map((t) => t.id))));
        }
        note = `Tags updated on ${okIds.length}.`;
        break;
      }
    }
    updateTag(CONTENT_TAG);
  }
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back}${sep}msg=${encodeURIComponent(note || "Nothing changed.")}`);
}

/* ---------- Categories (game sections) and tags ---------- */

const categorySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(80).optional().default(""),
  tagline: z.string().trim().max(200).default(""),
  description: z.string().trim().max(400).default(""),
  body: z.string().max(200_000).default(""),
  coverImage: imagePath.default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colour must look like #d4001a").default("#d4001a"),
  sortOrder: z.coerce.number().int().default(0),
});

export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireCap("manage_categories", "action");
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const { id, slug: rawSlug, ...values } = parsed.data;
  if (id) {
    await db.update(category).set({ ...values, updatedAt: new Date() }).where(eq(category.id, id));
    updateTag(CONTENT_TAG);
    return { ok: "Category updated." };
  }
  const slug = slugify(rawSlug || values.name);
  if (!slug || (await slugTaken(slug))) return { error: `The URL /${slug} is already used.` };
  const [row] = await db.insert(category).values({ ...values, slug }).returning({ id: category.id });
  updateTag(CONTENT_TAG);
  return { ok: "Category added.", id: row.id };
}

export async function deleteCategory(formData: FormData) {
  await requireCap("manage_categories", "action");
  const id = Number(formData.get("id"));
  if (id) await db.delete(category).where(eq(category.id, id));
  updateTag(CONTENT_TAG);
  redirect("/admin/categories?msg=Category%20deleted.");
}

export async function saveTag(formData: FormData) {
  await requireCap("manage_categories", "action");
  const id = Number(formData.get("id")) || undefined;
  const name = String(formData.get("name") || "").trim().slice(0, 80);
  const slug = slugify(String(formData.get("slug") || "") || name);
  const description = String(formData.get("description") || "").trim().slice(0, 400);
  if (!name || !slug) redirect("/admin/tags?msg=Please%20enter%20a%20name.");
  if (id) await db.update(tag).set({ name, slug, description }).where(eq(tag.id, id));
  else await db.insert(tag).values({ name, slug, description }).onConflictDoNothing();
  updateTag(CONTENT_TAG);
  redirect(`/admin/tags?msg=${encodeURIComponent(id ? "Tag updated." : "Tag added.")}`);
}

export async function deleteTags(formData: FormData) {
  await requireCap("manage_categories", "action");
  const ids = formData.getAll("ids").map(Number).filter(Boolean);
  const single = Number(formData.get("id"));
  if (single) ids.push(single);
  if (ids.length) await db.delete(tag).where(inArray(tag.id, ids));
  updateTag(CONTENT_TAG);
  redirect("/admin/tags?msg=Tags%20deleted.");
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/admin/login");
}

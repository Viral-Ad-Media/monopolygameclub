"use server";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect as nav } from "next/navigation";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { db } from "@/db";
import { account, comment, post, redirect, ROLES, session, user, COMMENT_STATUSES } from "@/db/schema";
import { CONTENT_TAG } from "@/lib/content";
import { OPTIONS_TAG, getSettingsFresh, setOption, type MenuItem, type Settings, type Widget } from "@/lib/options";
import { REDIRECTS_TAG, invalidateRedirects } from "@/lib/redirects";
import { analyzeSeo } from "@/lib/seo";
import { requireCap, requireUser } from "@/lib/session";

const back = (path: string, msg: string) => nav(`${path}?msg=${encodeURIComponent(msg)}`);
const str = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
const bool = (fd: FormData, k: string) => fd.get(k) === "on";

/* ---------- Settings ---------- */

export async function saveSettings(formData: FormData) {
  await requireCap("manage_options", "action");
  const section = str(formData, "section") as keyof Settings;
  const s = await getSettingsFresh();
  switch (section) {
    case "general":
      await setOption("general", {
        siteTitle: str(formData, "siteTitle", 120) || s.general.siteTitle,
        tagline: str(formData, "tagline", 200),
        description: str(formData, "description", 400),
      });
      break;
    case "reading":
      await setOption("reading", {
        postsPerPage: Math.min(100, Math.max(1, Number(formData.get("postsPerPage")) || 12)),
        searchEngineVisible: !bool(formData, "discourage"),
      });
      break;
    case "discussion":
      await setOption("discussion", {
        commentsEnabled: bool(formData, "commentsEnabled"),
        moderation: bool(formData, "moderation"),
        closeAfterDays: Math.max(0, Number(formData.get("closeAfterDays")) || 0),
      });
      break;
    case "seo":
      await setOption("seo", {
        minScore: Math.min(100, Math.max(0, Number(formData.get("minScore")) || 80)),
        enforce: bool(formData, "enforce"),
        siteHost: str(formData, "siteHost", 200).replace(/^https?:\/\//, "").replace(/\/.*$/, "") || s.seo.siteHost,
      });
      break;
  }
  updateTag(OPTIONS_TAG);
  updateTag(CONTENT_TAG);
  back(`/admin/settings/${section}`, "Settings saved.");
}

/** Recomputes the stored SEO score of every post (after changing rules or the site host). */
export async function rescoreAll() {
  await requireCap("edit_others_posts", "action");
  const settings = await getSettingsFresh();
  const rows = await db.select().from(post).where(ne(post.status, "trash"));
  for (const r of rows) {
    const used = rows.filter((x) => x.id !== r.id && x.type === "post").map((x) => (x.focusKeyword ?? "").toLowerCase()).filter(Boolean);
    const { score } = analyzeSeo({ ...r, usedKeywords: used, siteHost: settings.seo.siteHost });
    if (score !== r.seoScore) await db.update(post).set({ seoScore: score }).where(eq(post.id, r.id));
  }
  back("/admin/seo", `Re-checked ${rows.length} items.`);
}

/* ---------- Menus and widgets ---------- */

const menuSchema = z.array(z.object({ label: z.string().trim().min(1).max(60), href: z.string().trim().min(1).max(500) })).max(30);

export async function saveMenus(formData: FormData) {
  await requireCap("manage_options", "action");
  const parse = (k: string): MenuItem[] => {
    try {
      return menuSchema.parse(JSON.parse(String(formData.get(k) || "[]")));
    } catch {
      return [];
    }
  };
  await setOption("menus", { header: parse("header"), footer: parse("footer") });
  updateTag(OPTIONS_TAG);
  back("/admin/appearance/menus", "Menus saved.");
}

const widgetSchema = z.array(
  z.discriminatedUnion("type", [
    z.object({ type: z.literal("text"), title: z.string().max(80), text: z.string().max(2000) }),
    z.object({ type: z.literal("links"), title: z.string().max(80), links: menuSchema }),
    z.object({ type: z.literal("games"), title: z.string().max(80) }),
    z.object({ type: z.literal("recent"), title: z.string().max(80), count: z.coerce.number().int().min(1).max(10) }),
  ]),
).max(8);

export async function saveWidgets(formData: FormData) {
  await requireCap("manage_options", "action");
  let footer: Widget[] = [];
  try {
    footer = widgetSchema.parse(JSON.parse(String(formData.get("footer") || "[]")));
  } catch {
    back("/admin/appearance/widgets", "Couldn't save: check the widget fields.");
  }
  await setOption("widgets", { footer });
  updateTag(OPTIONS_TAG);
  back("/admin/appearance/widgets", "Widgets saved.");
}

/* ---------- Redirects ---------- */

function normalizePath(p: string) {
  const s = p.trim();
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return (u.pathname.replace(/\/+$/, "") || "/") + u.search;
    } catch {
      return "";
    }
  }
  return ("/" + s.replace(/^\/+/, "")).replace(/(.)\/+$/, "$1");
}

export async function saveRedirect(formData: FormData) {
  await requireCap("import_export", "action");
  const id = Number(formData.get("id")) || undefined;
  const source = normalizePath(str(formData, "source", 500));
  const destRaw = str(formData, "destination", 1000);
  const destination = /^https?:\/\//i.test(destRaw) ? destRaw : normalizePath(destRaw);
  const statusCode = [301, 302, 307, 308].includes(Number(formData.get("statusCode"))) ? Number(formData.get("statusCode")) : 301;
  if (!source || source === "/" || !destination) back("/admin/tools/redirects", "Enter a source path and a destination.");
  if (source.startsWith("/admin") || source.startsWith("/api") || source.startsWith("/_next")) back("/admin/tools/redirects", "That source path can't be redirected.");
  if (source === destination) back("/admin/tools/redirects", "Source and destination are the same.");
  if (id) await db.update(redirect).set({ source, destination, statusCode }).where(eq(redirect.id, id));
  else await db.insert(redirect).values({ source, destination, statusCode }).onConflictDoUpdate({ target: redirect.source, set: { destination, statusCode } });
  updateTag(REDIRECTS_TAG);
  invalidateRedirects();
  back("/admin/tools/redirects", id ? "Redirect updated." : "Redirect added.");
}

export async function deleteRedirects(formData: FormData) {
  await requireCap("import_export", "action");
  const ids = formData.getAll("ids").map(Number).filter(Boolean);
  const one = Number(formData.get("id"));
  if (one) ids.push(one);
  if (ids.length) await db.delete(redirect).where(inArray(redirect.id, ids));
  updateTag(REDIRECTS_TAG);
  invalidateRedirects();
  back("/admin/tools/redirects", "Deleted.");
}

/* ---------- Comments ---------- */

export async function moderateComments(formData: FormData) {
  await requireCap("moderate_comments", "action");
  const action = String(formData.get("action") || "");
  const ids = formData.getAll("ids").map(Number).filter(Boolean);
  const one = Number(formData.get("id"));
  if (one) ids.push(one);
  const backTo = String(formData.get("back") || "/admin/comments");
  if (ids.length) {
    if (action === "delete") await db.delete(comment).where(and(inArray(comment.id, ids), inArray(comment.status, ["spam", "trash"])));
    else if ((COMMENT_STATUSES as readonly string[]).includes(action)) await db.update(comment).set({ status: action as "approved" }).where(inArray(comment.id, ids));
    updateTag(CONTENT_TAG);
  }
  nav(`${backTo}${backTo.includes("?") ? "&" : "?"}msg=${encodeURIComponent("Comments updated.")}`);
}

export async function replyToComment(formData: FormData) {
  const u = await requireCap("moderate_comments", "action");
  const parentId = Number(formData.get("parentId"));
  const content = str(formData, "content", 5000);
  const [parent] = await db.select().from(comment).where(eq(comment.id, parentId));
  if (!parent || !content) back("/admin/comments", "Write a reply first.");
  await db.update(comment).set({ status: "approved" }).where(eq(comment.id, parentId));
  await db.insert(comment).values({ postId: parent.postId, parentId, authorName: u.name, authorEmail: u.email, userId: u.id, content, status: "approved" });
  updateTag(CONTENT_TAG);
  back("/admin/comments", "Reply posted.");
}

/* ---------- Users ---------- */

const userSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(ROLES),
  bio: z.string().trim().max(1000).default(""),
  password: z.string().max(200).default(""),
});

export async function createUser(formData: FormData) {
  await requireCap("manage_users", "action");
  const parsed = userSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back("/admin/users/new", parsed.error!.issues[0].message);
  const d = parsed.data!;
  if (d.password.length < 10) back("/admin/users/new", "Password must be at least 10 characters.");
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, d.email));
  if (exists) back("/admin/users/new", "A user with that email already exists.");
  const id = randomUUID();
  await db.insert(user).values({ id, name: d.name, email: d.email, role: d.role, bio: d.bio, emailVerified: true });
  await db.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(d.password) });
  back("/admin/users", `User ${d.email} created.`);
}

export async function updateUser(formData: FormData) {
  const me = await requireUser();
  const id = String(formData.get("id") || "");
  const self = id === me.id;
  if (!self) await requireCap("manage_users", "action");
  const path = self && !formData.get("fromUsers") ? "/admin/profile" : `/admin/users/${id}`;
  const parsed = userSchema.safeParse({ ...Object.fromEntries(formData), role: formData.get("role") ?? me.role });
  if (!parsed.success) back(path, parsed.error!.issues[0].message);
  const d = parsed.data!;
  const [dupe] = await db.select({ id: user.id }).from(user).where(and(eq(user.email, d.email), ne(user.id, id)));
  if (dupe) back(path, "Another user has that email.");
  const [target] = await db.select().from(user).where(eq(user.id, id));
  if (!target) back("/admin/users", "User not found.");
  // Only administrators change roles, and the last administrator can't demote themselves.
  let role = target.role;
  if (me.role === "administrator" && d.role !== target.role) {
    if (target.role === "administrator") {
      const admins = await db.select({ id: user.id }).from(user).where(eq(user.role, "administrator"));
      if (admins.length <= 1) back(path, "You can't remove the last administrator.");
    }
    role = d.role;
  }
  await db.update(user).set({ name: d.name, email: d.email, bio: d.bio, role, updatedAt: new Date() }).where(eq(user.id, id));
  if (d.password) {
    if (d.password.length < 10) back(path, "Password must be at least 10 characters.");
    const hash = await hashPassword(d.password);
    const [acc] = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, id), eq(account.providerId, "credential")));
    if (acc) await db.update(account).set({ password: hash, updatedAt: new Date() }).where(eq(account.id, acc.id));
    else await db.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
    if (!self) await db.delete(session).where(eq(session.userId, id));
  }
  back(path, "Profile updated.");
}

export async function deleteUsers(formData: FormData) {
  const me = await requireCap("manage_users", "action");
  const ids = formData.getAll("ids").map(String).filter((i) => i && i !== me.id);
  const one = String(formData.get("id") || "");
  if (one && one !== me.id) ids.push(one);
  if (ids.length) {
    // Reassign their content to the current admin, like WordPress offers.
    await db.update(post).set({ authorId: me.id }).where(inArray(post.authorId, ids));
    await db.delete(user).where(inArray(user.id, ids));
  }
  back("/admin/users", ids.length ? "Deleted. Their posts now belong to you." : "You can't delete yourself.");
}

/** Makes a one-time password reset link (valid 24h) an admin can send to a user. */
export async function makeResetLink(formData: FormData) {
  await requireCap("manage_users", "action");
  const id = String(formData.get("id") || "");
  const [u] = await db.select().from(user).where(eq(user.id, id));
  if (!u) back("/admin/users", "User not found.");
  const { createResetToken } = await import("@/lib/password-reset");
  const token = await createResetToken(u.id);
  nav(`/admin/users/${id}?reset=${encodeURIComponent(token)}`);
}

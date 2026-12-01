import { notFound, redirect } from "next/navigation";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProduct, category, postTag, post, revision, tag, user as userTable } from "@/db/schema";
import { usedKeywords } from "@/app/admin/actions";
import { getSettingsFresh } from "@/lib/options";
import { can } from "@/lib/roles";
import { requireUser } from "@/lib/session";
import { Editor, type EditorPost } from "./editor";

const toLocal = (d: Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 16) : "");

/** Loads everything the block editor needs and renders it. */
export async function EditorScreen({ type, id, notice }: { type: "post" | "page"; id?: number; notice?: string }) {
  const user = await requireUser();
  if (!can(user.role, type === "page" ? "edit_pages" : "edit_posts")) redirect("/admin?denied=1");
  const settings = await getSettingsFresh();

  let data: EditorPost = {
    type,
    title: "",
    slug: "",
    excerpt: "",
    body: "",
    coverImage: "",
    coverAlt: "",
    categoryId: null,
    tags: "",
    seoTitle: "",
    seoDescription: "",
    focusKeyword: "",
    secondaryKeywords: "",
    showToc: true,
    allowComments: type === "post",
    status: "draft",
    publishedAt: "",
    authorName: user.name,
  };
  let revisions = 0;
  let autosave = null;
  if (id) {
    const [p] = await db.select({ post, authorName: userTable.name }).from(post).leftJoin(userTable, eq(post.authorId, userTable.id)).where(eq(post.id, id));
    if (!p || p.post.type !== type) notFound();
    const editable = type === "page" || can(user.role, "edit_others_posts") || p.post.authorId === user.id;
    if (!editable) redirect("/admin?denied=1");
    const tags = await db.select({ name: tag.name }).from(postTag).innerJoin(tag, eq(postTag.tagId, tag.id)).where(eq(postTag.postId, id)).orderBy(asc(tag.name));
    const x = p.post;
    data = {
      id: x.id,
      type,
      title: x.title,
      slug: x.slug,
      excerpt: x.excerpt,
      body: x.body,
      coverImage: x.coverImage ?? "",
      coverAlt: x.coverAlt,
      categoryId: x.categoryId,
      tags: tags.map((t) => t.name).join(", "),
      seoTitle: x.seoTitle ?? "",
      seoDescription: x.seoDescription ?? "",
      focusKeyword: x.focusKeyword ?? "",
      secondaryKeywords: x.secondaryKeywords ?? "",
      showToc: x.showToc,
      allowComments: x.allowComments,
      status: x.status,
      publishedAt: toLocal(x.publishedAt),
      authorName: p.authorName ?? "—",
    };
    const [[rc], [auto]] = await Promise.all([
      db.select({ n: count() }).from(revision).where(and(eq(revision.postId, id), eq(revision.kind, "revision"))),
      db.select().from(revision).where(and(eq(revision.postId, id), eq(revision.kind, "autosave"))).orderBy(desc(revision.createdAt)).limit(1),
    ]);
    revisions = rc?.n ?? 0;
    if (auto && auto.createdAt > x.updatedAt && (auto.body !== x.body || auto.title !== x.title)) {
      autosave = { title: auto.title, body: auto.body, excerpt: auto.excerpt, seoTitle: auto.seoTitle ?? "", seoDescription: auto.seoDescription ?? "", focusKeyword: auto.focusKeyword ?? "", at: auto.createdAt.toISOString() };
    }
  }

  const [categories, products, used] = await Promise.all([
    db.select({ id: category.id, name: category.name }).from(category).orderBy(asc(category.sortOrder)),
    db.select().from(affiliateProduct).orderBy(desc(affiliateProduct.updatedAt)),
    usedKeywords(id),
  ]);

  return (
    <Editor
      key={id ?? "new"}
      post={data}
      categories={categories}
      usedKeywords={used}
      minScore={settings.seo.minScore}
      enforce={settings.seo.enforce}
      siteHost={settings.seo.siteHost}
      canPublish={can(user.role, type === "page" ? "edit_pages" : "publish_posts")}
      revisions={revisions}
      autosave={autosave}
      products={products}
      notice={notice}
    />
  );
}

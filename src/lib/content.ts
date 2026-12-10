import "server-only";
import { and, asc, desc, eq, gt, inArray, lte, min } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { REDIRECTS_TAG } from "@/lib/redirects";
import { affiliateProduct, category, comment, post, postTag, redirect, tag } from "@/db/schema";

export const CONTENT_TAG = "content";

const publishedNow = () =>
  and(eq(post.status, "published"), lte(post.publishedAt, new Date()));

/**
 * How long cached post data stays fresh: a day, or until the next scheduled post is due
 * when that is sooner. Saving anything in the admin refreshes CONTENT_TAG straight away,
 * so the timer only exists to make scheduled posts appear on time.
 */
async function publishedLife() {
  const [next] = await db
    .select({ at: min(post.publishedAt) })
    .from(post)
    .where(and(eq(post.status, "published"), gt(post.publishedAt, new Date())));
  const wait = next?.at ? Math.ceil((next.at.getTime() - Date.now()) / 1000) : Infinity;
  if (wait >= 86400) return cacheLife("days");
  const revalidate = Math.max(60, wait);
  cacheLife({ stale: 300, revalidate, expire: revalidate + 3600 });
}

/** Published blog posts only (not pages). */
const publishedPosts = () => and(publishedNow(), eq(post.type, "post"));

const listFields = {
  id: post.id,
  slug: post.slug,
  title: post.title,
  excerpt: post.excerpt,
  coverImage: post.coverImage,
  coverAlt: post.coverAlt,
  publishedAt: post.publishedAt,
  categorySlug: category.slug,
  categoryName: category.name,
  categoryColor: category.color,
};

export type PostListItem = Awaited<ReturnType<typeof getLatestPosts>>[number];

export async function getCategories() {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  return db.select().from(category).orderBy(asc(category.sortOrder), asc(category.name));
}

export async function getLatestPosts(limit = 100) {
  "use cache";
  await publishedLife();
  cacheTag(CONTENT_TAG);
  return db
    .select(listFields)
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .where(publishedPosts())
    .orderBy(desc(post.publishedAt))
    .limit(limit);
}

export async function getPostsInCategory(categoryId: number) {
  "use cache";
  await publishedLife();
  cacheTag(CONTENT_TAG);
  return db
    .select(listFields)
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .where(and(publishedPosts(), eq(post.categoryId, categoryId)))
    .orderBy(desc(post.publishedAt));
}

/** Resolves a top-level slug to either a published post or a game category. */
export async function getBySlug(slug: string) {
  "use cache";
  await publishedLife();
  cacheTag(CONTENT_TAG);
  const [p] = await db
    .select({ post, category })
    .from(post)
    .leftJoin(category, eq(post.categoryId, category.id))
    .where(and(eq(post.slug, slug), publishedNow()))
    .limit(1);
  if (p) return { kind: "post" as const, post: p.post, category: p.category };
  const [c] = await db.select().from(category).where(eq(category.slug, slug)).limit(1);
  if (c) return { kind: "category" as const, category: c };
  return null;
}

export async function getAllSlugs() {
  "use cache";
  await publishedLife();
  cacheTag(CONTENT_TAG);
  const posts = await db
    .select({ slug: post.slug, updatedAt: post.updatedAt })
    .from(post)
    .where(publishedNow());
  const cats = await db
    .select({ slug: category.slug, updatedAt: category.updatedAt })
    .from(category);
  return [...cats, ...posts];
}

/** Sources in the redirect manager (lowercase, no trailing slash), so the sitemap can leave them out. */
export async function getRedirectSources() {
  "use cache";
  cacheLife("days");
  cacheTag(REDIRECTS_TAG);
  const rows = await db.select({ source: redirect.source }).from(redirect);
  return rows.map((r) => (r.source.replace(/(.)\/+$/, "$1") || "/").toLowerCase());
}

/** Affiliate products for [product id=N] shortcodes. */
export async function getProductsByIds(ids: number[]) {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  const unique = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (!unique.length) return [];
  return db.select().from(affiliateProduct).where(inArray(affiliateProduct.id, unique));
}

/** Approved comments on a post, oldest first. */
export async function getApprovedComments(postId: number) {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  return db
    .select({ id: comment.id, parentId: comment.parentId, authorName: comment.authorName, authorUrl: comment.authorUrl, content: comment.content, createdAt: comment.createdAt })
    .from(comment)
    .where(and(eq(comment.postId, postId), eq(comment.status, "approved")))
    .orderBy(asc(comment.createdAt));
}

export async function getPostTags(postId: number) {
  "use cache";
  cacheLife("days");
  cacheTag(CONTENT_TAG);
  return db
    .select({ slug: tag.slug, name: tag.name })
    .from(postTag)
    .innerJoin(tag, eq(postTag.tagId, tag.id))
    .where(eq(postTag.postId, postId))
    .orderBy(asc(tag.name));
}

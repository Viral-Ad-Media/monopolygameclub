/**
 * Loads the game sections and articles in src/content into the database.
 *
 *   npm run db:seed              # add anything missing, keep edits made in the admin
 *   npm run db:seed -- --overwrite  # reset seeded items to the files' content
 *   tsx scripts/seed.ts --if-empty  # seed an empty database, or upgrade an existing one (used by vercel-build)
 *
 * Upgrades: when CONTENT_VERSION goes up, seeded articles that were never edited in
 * the admin are refreshed from the files. Edited articles keep their text and only get
 * missing SEO fields filled in. Every post's SEO score is then recalculated.
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { eq, sql } from "drizzle-orm";
import { analyzeSeo } from "../src/lib/seo";
import { closeDb, db, schema } from "./db";

/** Bump when the article files change in a way production should pick up. */
const CONTENT_VERSION = 2;

const overwrite = process.argv.includes("--overwrite");
const ifEmpty = process.argv.includes("--if-empty");
const root = path.join(process.cwd(), "src", "content");

function read(dir: string) {
  return fs
    .readdirSync(path.join(root, dir))
    .filter((f) => f.endsWith(".md"))
    .map((f) => matter(fs.readFileSync(path.join(root, dir, f), "utf8")));
}

function postValues(data: Record<string, unknown>, content: string, categoryId: number) {
  return {
    slug: String(data.slug),
    title: String(data.title),
    excerpt: String(data.excerpt ?? ""),
    body: content.trim(),
    coverImage: (data.coverImage as string) ?? null,
    coverAlt: String(data.coverAlt ?? ""),
    categoryId,
    seoTitle: (data.seoTitle as string) ?? null,
    seoDescription: (data.seoDescription as string) ?? null,
    focusKeyword: (data.focusKeyword as string) ?? null,
    secondaryKeywords: (data.secondaryKeywords as string) ?? null,
    status: "published" as const,
    publishedAt: new Date(String(data.publishedAt)),
  };
}

async function contentVersion() {
  try {
    const [row] = await db.select().from(schema.option).where(eq(schema.option.key, "content_version"));
    return Number(row?.value ?? 1);
  } catch {
    return 1;
  }
}

/** Recalculates every post's SEO score with the current analyzer. */
async function rescore() {
  const [opt] = await db.select().from(schema.option).where(eq(schema.option.key, "seo"));
  const siteHost = (opt?.value as { siteHost?: string } | undefined)?.siteHost ?? "monopolygameclub.com";
  const all = await db.select().from(schema.post);
  for (const p of all) {
    const usedKeywords = all
      .filter((o) => o.id !== p.id && o.type === "post" && o.status !== "trash")
      .map((o) => (o.focusKeyword ?? "").trim().toLowerCase())
      .filter(Boolean);
    const { score } = analyzeSeo({ ...p, usedKeywords, siteHost });
    if (score !== p.seoScore) await db.update(schema.post).set({ seoScore: score }).where(eq(schema.post.id, p.id));
  }
}

async function upgrade() {
  const version = await contentVersion();
  if (version >= CONTENT_VERSION) {
    console.log("Database already has content; nothing to upgrade.");
    return;
  }
  const cats = await db.select().from(schema.category);
  const idBySlug = new Map(cats.map((c) => [c.slug, c.id]));
  let refreshed = 0;
  let filled = 0;
  for (const { data, content } of read("posts")) {
    const [row] = await db.select().from(schema.post).where(eq(schema.post.slug, String(data.slug)));
    if (!row) continue;
    const values = postValues(data, content, idBySlug.get(String(data.category)) ?? row.categoryId ?? 0);
    // Untouched since seeding: created and updated within a minute of each other.
    const untouched = Math.abs(row.updatedAt.getTime() - row.createdAt.getTime()) < 60_000;
    if (untouched) {
      // Keep status, publish date and category as they are in the database.
      await db
        .update(schema.post)
        .set({
          title: values.title, excerpt: values.excerpt, body: values.body, coverImage: values.coverImage, coverAlt: values.coverAlt,
          seoTitle: values.seoTitle, seoDescription: values.seoDescription, focusKeyword: values.focusKeyword,
          secondaryKeywords: values.secondaryKeywords, updatedAt: row.createdAt,
        })
        .where(eq(schema.post.id, row.id));
      refreshed++;
    } else if (!row.focusKeyword && values.focusKeyword) {
      await db
        .update(schema.post)
        .set({ focusKeyword: values.focusKeyword, secondaryKeywords: row.secondaryKeywords ?? values.secondaryKeywords })
        .where(eq(schema.post.id, row.id));
      filled++;
    }
  }
  await rescore();
  await db
    .insert(schema.option)
    .values({ key: "content_version", value: CONTENT_VERSION })
    .onConflictDoUpdate({ target: schema.option.key, set: { value: CONTENT_VERSION } });
  console.log(`Upgraded content to v${CONTENT_VERSION}: ${refreshed} articles refreshed, ${filled} got SEO keywords.`);
}

async function main() {
  if (ifEmpty) {
    const [existing] = await db.select({ id: schema.category.id }).from(schema.category).limit(1);
    if (existing) {
      await upgrade();
      return;
    }
  }
  const categories = read("categories");
  for (const { data, content } of categories) {
    const values = {
      slug: String(data.slug),
      name: String(data.name),
      tagline: String(data.tagline ?? ""),
      description: String(data.description ?? ""),
      body: content.trim(),
      coverImage: data.coverImage ?? null,
      color: String(data.color ?? "#d4001a"),
      sortOrder: Number(data.sortOrder ?? 0),
    };
    const q = db.insert(schema.category).values(values);
    await (overwrite
      ? q.onConflictDoUpdate({
          target: schema.category.slug,
          set: { ...values, updatedAt: new Date() },
        })
      : q.onConflictDoNothing());
  }

  const cats = await db.select().from(schema.category);
  const idBySlug = new Map(cats.map((c) => [c.slug, c.id]));

  const posts = read("posts");
  for (const { data, content } of posts) {
    const categoryId = idBySlug.get(String(data.category));
    if (!categoryId) throw new Error(`Unknown category "${data.category}" in ${data.slug}`);
    const values = postValues(data, content, categoryId);
    const q = db.insert(schema.post).values(values);
    await (overwrite
      ? q.onConflictDoUpdate({
          target: schema.post.slug,
          set: { ...values, updatedAt: new Date() },
        })
      : q.onConflictDoNothing());
  }

  await rescore();
  await db
    .insert(schema.option)
    .values({ key: "content_version", value: CONTENT_VERSION })
    .onConflictDoUpdate({ target: schema.option.key, set: { value: CONTENT_VERSION } });

  const [{ count }] = await db.execute<{ count: string }>(
    sql`select count(*)::text as count from post`,
  ).then((r) => ("rows" in r ? r.rows : r) as { count: string }[]);
  console.log(
    `Seeded ${categories.length} game sections and ${posts.length} articles (${count} posts in database).`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(closeDb);

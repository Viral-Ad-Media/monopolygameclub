import "server-only";
/**
 * Import and export, like WordPress's Tools › Import / Export.
 * Exports are portable JSON keyed by slug, so they can be imported into
 * another copy of the site. WordPress WXR files can be imported too.
 */
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProduct, category, option, post, postTag, redirect, tag, user } from "@/db/schema";
import { slugify } from "./markdown";
import { DEFAULT_SETTINGS, getSettingsFresh } from "./options";
import { analyzeSeo } from "./seo";

export const EXPORT_SECTIONS = ["content", "products", "redirects", "settings"] as const;
export type ExportSection = (typeof EXPORT_SECTIONS)[number];

export type ExportFile = {
  format: "mgc-export";
  version: 1;
  exportedAt: string;
  categories?: { slug: string; name: string; tagline: string; description: string; body: string; coverImage: string | null; color: string; sortOrder: number }[];
  tags?: { slug: string; name: string; description: string }[];
  posts?: {
    type: "post" | "page"; slug: string; title: string; excerpt: string; body: string; coverImage: string | null; coverAlt: string;
    category: string | null; tags: string[]; author: string | null; seoTitle: string | null; seoDescription: string | null;
    focusKeyword: string | null; secondaryKeywords: string | null; showToc: boolean; allowComments: boolean;
    status: string; publishedAt: string | null; createdAt: string; updatedAt: string;
  }[];
  products?: { id: number; name: string; imageUrl: string; imageAlt: string; productUrl: string; price: string; badge: string | null; description: string; buttonLabel: string; rating: number | null; layout: string; accentColor: string }[];
  redirects?: { source: string; destination: string; statusCode: number }[];
  options?: Record<string, unknown>;
};

export async function buildExport(sections: ExportSection[]): Promise<ExportFile> {
  const out: ExportFile = { format: "mgc-export", version: 1, exportedAt: new Date().toISOString() };
  if (sections.includes("content")) {
    const cats = await db.select().from(category);
    const tags = await db.select().from(tag);
    const posts = await db.select().from(post);
    const links = await db.select().from(postTag);
    const users = await db.select({ id: user.id, email: user.email }).from(user);
    out.categories = cats.map(({ slug, name, tagline, description, body, coverImage, color, sortOrder }) => ({ slug, name, tagline, description, body, coverImage, color, sortOrder }));
    out.tags = tags.map(({ slug, name, description }) => ({ slug, name, description }));
    out.posts = posts.filter((p) => p.status !== "trash").map((p) => ({
      type: p.type, slug: p.slug, title: p.title, excerpt: p.excerpt, body: p.body, coverImage: p.coverImage, coverAlt: p.coverAlt,
      category: cats.find((c) => c.id === p.categoryId)?.slug ?? null,
      tags: links.filter((l) => l.postId === p.id).map((l) => tags.find((t) => t.id === l.tagId)?.slug).filter((s): s is string => !!s),
      author: users.find((u) => u.id === p.authorId)?.email ?? null,
      seoTitle: p.seoTitle, seoDescription: p.seoDescription, focusKeyword: p.focusKeyword, secondaryKeywords: p.secondaryKeywords,
      showToc: p.showToc, allowComments: p.allowComments, status: p.status,
      publishedAt: p.publishedAt?.toISOString() ?? null, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
    }));
  }
  if (sections.includes("products")) {
    out.products = (await db.select().from(affiliateProduct)).map((p) => ({ id: p.id, name: p.name, imageUrl: p.imageUrl, imageAlt: p.imageAlt, productUrl: p.productUrl, price: p.price, badge: p.badge, description: p.description, buttonLabel: p.buttonLabel, rating: p.rating, layout: p.layout, accentColor: p.accentColor }));
  }
  if (sections.includes("redirects")) {
    out.redirects = (await db.select().from(redirect)).map(({ source, destination, statusCode }) => ({ source, destination, statusCode }));
  }
  if (sections.includes("settings")) {
    const rows = await db.select().from(option);
    out.options = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }
  return out;
}

export type ImportReport = { created: number; updated: number; skipped: number; drafted: number; products: number; redirects: number; settings: number; notes: string[] };

type ImportPost = {
  type: "post" | "page"; slug: string; title: string; excerpt: string; body: string; coverImage: string | null; coverAlt: string;
  category: string | null; categoryName?: string; tags: string[]; author: string | null; seoTitle: string | null; seoDescription: string | null;
  focusKeyword: string | null; secondaryKeywords: string | null; showToc: boolean; allowComments: boolean;
  status: string; publishedAt: string | null;
};

const s = (v: unknown, max = 200_000) => (typeof v === "string" ? v.slice(0, max) : "");
const sn = (v: unknown, max = 2000) => (typeof v === "string" && v.trim() ? v.slice(0, max) : null);

/** Imports posts, categories and tags. Existing slugs are skipped unless overwrite is on. */
async function importPosts(items: ImportPost[], opts: { overwrite: boolean; asDrafts: boolean; userId: string }, report: ImportReport, productMap: Map<number, number>) {
  const settings = await getSettingsFresh();
  const cats = await db.select({ id: category.id, slug: category.slug }).from(category);
  const users = await db.select({ id: user.id, email: user.email }).from(user);
  const used = (await db.select({ k: post.focusKeyword }).from(post)).map((r) => (r.k ?? "").toLowerCase()).filter(Boolean);
  for (const raw of items) {
    const slug = slugify(raw.slug || raw.title);
    if (!slug || !raw.title) { report.skipped++; continue; }
    let body = raw.body;
    if (productMap.size) body = body.replace(/^\[product\s+id=["']?(\d+)["']?\s*\]$/gim, (m, id) => (productMap.has(Number(id)) ? `[product id=${productMap.get(Number(id))}]` : m));
    let categoryId: number | null = null;
    if (raw.category) {
      const cslug = slugify(raw.category);
      let c = cats.find((x) => x.slug === cslug);
      if (!c && cslug) {
        const [row] = await db.insert(category).values({ slug: cslug, name: raw.categoryName || raw.category }).onConflictDoNothing().returning({ id: category.id, slug: category.slug });
        if (row) { c = row; cats.push(row); }
      }
      categoryId = c?.id ?? null;
    }
    const type = raw.type === "page" ? "page" : "post";
    let status = (["draft", "pending", "published"].includes(raw.status) ? raw.status : "draft") as "draft" | "pending" | "published";
    if (opts.asDrafts) status = "draft";
    const values = {
      type, slug, title: raw.title.slice(0, 300), excerpt: raw.excerpt.slice(0, 1000), body, coverImage: raw.coverImage, coverAlt: raw.coverAlt,
      categoryId, seoTitle: raw.seoTitle, seoDescription: raw.seoDescription, focusKeyword: raw.focusKeyword, secondaryKeywords: raw.secondaryKeywords,
      showToc: raw.showToc, allowComments: raw.allowComments,
      authorId: users.find((u) => u.email === raw.author)?.id ?? opts.userId,
      publishedAt: raw.publishedAt ? new Date(raw.publishedAt) : status === "published" ? new Date() : null,
    } as const;
    const score = analyzeSeo({ ...values, usedKeywords: used, siteHost: settings.seo.siteHost }).score;
    if (type === "post" && status === "published" && settings.seo.enforce && score < settings.seo.minScore) {
      status = "draft";
      report.drafted++;
    }
    const [existing] = await db.select({ id: post.id }).from(post).where(eq(post.slug, slug));
    let id: number;
    if (existing) {
      if (!opts.overwrite) { report.skipped++; continue; }
      await db.update(post).set({ ...values, status, seoScore: score, updatedAt: new Date() }).where(eq(post.id, existing.id));
      id = existing.id;
      report.updated++;
    } else {
      const [row] = await db.insert(post).values({ ...values, status, seoScore: score }).returning({ id: post.id });
      id = row.id;
      report.created++;
    }
    if (raw.focusKeyword) used.push(raw.focusKeyword.toLowerCase());
    const tagSlugs = [...new Set(raw.tags.map((t) => slugify(t)).filter(Boolean))].slice(0, 30);
    await db.delete(postTag).where(eq(postTag.postId, id));
    if (tagSlugs.length) {
      for (const t of raw.tags) {
        const ts = slugify(t);
        if (ts) await db.insert(tag).values({ slug: ts, name: t.includes("-") && !t.includes(" ") ? t.replace(/-/g, " ") : t }).onConflictDoNothing();
      }
      const tagRows = await db.select({ id: tag.id }).from(tag).where(inArray(tag.slug, tagSlugs));
      if (tagRows.length) await db.insert(postTag).values(tagRows.map((t) => ({ postId: id, tagId: t.id }))).onConflictDoNothing();
    }
  }
}

export async function importExport(data: unknown, opts: { overwrite: boolean; asDrafts: boolean; userId: string; withSettings: boolean }): Promise<ImportReport> {
  const report: ImportReport = { created: 0, updated: 0, skipped: 0, drafted: 0, products: 0, redirects: 0, settings: 0, notes: [] };
  const f = data as ExportFile;
  if (!f || f.format !== "mgc-export") throw new Error("This isn't a Monopoly Game Club export file.");

  for (const c of Array.isArray(f.categories) ? f.categories : []) {
    const slug = slugify(s(c.slug) || s(c.name));
    if (!slug) continue;
    const vals = { name: s(c.name, 200) || slug, tagline: s(c.tagline, 300), description: s(c.description, 1000), body: s(c.body), coverImage: sn(c.coverImage), color: /^#[0-9a-f]{6}$/i.test(s(c.color)) ? s(c.color) : "#d4001a", sortOrder: Number(c.sortOrder) || 0 };
    if (opts.overwrite) await db.insert(category).values({ slug, ...vals }).onConflictDoUpdate({ target: category.slug, set: vals });
    else await db.insert(category).values({ slug, ...vals }).onConflictDoNothing();
  }
  for (const t of Array.isArray(f.tags) ? f.tags : []) {
    const slug = slugify(s(t.slug) || s(t.name));
    if (slug) await db.insert(tag).values({ slug, name: s(t.name, 200) || slug, description: s(t.description, 1000) }).onConflictDoNothing();
  }

  // Products get new ids here, so shortcodes in imported posts are remapped.
  const productMap = new Map<number, number>();
  for (const p of Array.isArray(f.products) ? f.products : []) {
    if (!s(p.name) || !/^https?:\/\//i.test(s(p.productUrl))) continue;
    const existing = (await db.select({ id: affiliateProduct.id }).from(affiliateProduct).where(eq(affiliateProduct.productUrl, s(p.productUrl, 2000))))[0];
    if (existing) { productMap.set(Number(p.id), existing.id); continue; }
    const [row] = await db.insert(affiliateProduct).values({
      name: s(p.name, 200), imageUrl: s(p.imageUrl, 2000), imageAlt: s(p.imageAlt, 300), productUrl: s(p.productUrl, 2000), price: s(p.price, 50),
      badge: sn(p.badge, 40), description: s(p.description, 2000), buttonLabel: s(p.buttonLabel, 40) || "Check price",
      rating: typeof p.rating === "number" ? Math.min(5, Math.max(0, p.rating)) : null,
      layout: (["horizontal", "card", "compact"].includes(s(p.layout)) ? s(p.layout) : "horizontal") as "horizontal",
      accentColor: /^#[0-9a-f]{6}$/i.test(s(p.accentColor)) ? s(p.accentColor) : "#d4001a",
    }).returning({ id: affiliateProduct.id });
    productMap.set(Number(p.id), row.id);
    report.products++;
  }

  if (Array.isArray(f.posts)) {
    await importPosts(f.posts.map((p) => ({
      type: p.type === "page" ? "page" : "post", slug: s(p.slug, 200), title: s(p.title, 300), excerpt: s(p.excerpt, 1000), body: s(p.body),
      coverImage: sn(p.coverImage), coverAlt: s(p.coverAlt, 300), category: sn(p.category, 200), tags: Array.isArray(p.tags) ? p.tags.map((t) => s(t, 100)) : [],
      author: sn(p.author), seoTitle: sn(p.seoTitle, 300), seoDescription: sn(p.seoDescription, 500), focusKeyword: sn(p.focusKeyword, 100),
      secondaryKeywords: sn(p.secondaryKeywords, 300), showToc: p.showToc !== false, allowComments: p.allowComments !== false,
      status: s(p.status, 20), publishedAt: sn(p.publishedAt, 40),
    })), opts, report, productMap);
  }

  for (const r of Array.isArray(f.redirects) ? f.redirects : []) {
    const source = s(r.source, 500);
    if (!source.startsWith("/") || source === "/" || /^\/(admin|api|_next)/.test(source) || !s(r.destination)) continue;
    const statusCode = [301, 302, 307, 308].includes(Number(r.statusCode)) ? Number(r.statusCode) : 301;
    await db.insert(redirect).values({ source, destination: s(r.destination, 1000), statusCode }).onConflictDoUpdate({ target: redirect.source, set: { destination: s(r.destination, 1000), statusCode } });
    report.redirects++;
  }

  if (opts.withSettings && f.options && typeof f.options === "object") {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      const value = (f.options as Record<string, unknown>)[key];
      if (value && typeof value === "object") {
        await db.insert(option).values({ key, value }).onConflictDoUpdate({ target: option.key, set: { value } });
        report.settings++;
      }
    }
  } else if (f.options) {
    report.notes.push("Settings in the file were not imported (tick “Import settings, menus and widgets” to include them).");
  }
  return report;
}

/* ---------- WordPress WXR ---------- */

const decode = (t: string) =>
  t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&");

function tagText(xml: string, name: string) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  if (!m) return "";
  const inner = m[1].trim();
  const cdata = inner.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return cdata ? cdata[1] : decode(inner);
}

const attrOf = (tagHtml: string, name: string) => tagHtml.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"))?.slice(2).find((v) => v !== undefined) ?? "";

/** A small HTML → Markdown converter for common WordPress post markup. Anything else stays as HTML, which Markdown allows. */
export function htmlToMarkdown(html: string) {
  let h = html.replace(/\r\n/g, "\n").replace(/<!--\s*\/?wp:[\s\S]*?-->/g, "");
  h = h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "");
  const inline = (x: string) =>
    x.replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
      .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "*$2*")
      .replace(/<code>([\s\S]*?)<\/code>/gi, "`$1`")
      .replace(/<img\b[^>]*>/gi, (t) => `![${attrOf(t, "alt")}](${attrOf(t, "src")})`)
      .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_, a, txt) => `[${txt}](${attrOf(" " + a, "href")})`)
      .replace(/<br\s*\/?>/gi, "  \n")
      .replace(/<\/?span[^>]*>/gi, "");
  h = h.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, l, t) => `\n\n${"#".repeat(Math.max(2, Number(l)))} ${inline(t).replace(/<[^>]+>/g, "").trim()}\n\n`);
  h = h.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, t) => "\n\n" + inline(t).replace(/<\/?p[^>]*>/gi, "\n").trim().split("\n").filter((l: string) => l.trim()).map((l: string) => `> ${l.trim()}`).join("\n") + "\n\n");
  h = h.replace(/<(ul|ol)[^>]*>([\s\S]*?)<\/\1>/gi, (_, kind, inner) => {
    const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => inline(m[1]).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
    return "\n\n" + items.map((t, i) => `${kind.toLowerCase() === "ol" ? `${i + 1}.` : "-"} ${t}`).join("\n") + "\n\n";
  });
  h = h.replace(/<figure[^>]*>([\s\S]*?)<\/figure>/gi, (_, inner) => {
    const img = inner.match(/<img\b[^>]*>/i)?.[0];
    if (!img) return inner;
    const cap = inner.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1]?.replace(/<[^>]+>/g, "").trim();
    return `\n\n![${attrOf(img, "alt")}](${attrOf(img, "src")}${cap ? ` "${cap.replace(/"/g, "'")}"` : ""})\n\n`;
  });
  h = h.replace(/<hr[^>]*>/gi, "\n\n---\n\n");
  h = h.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, t) => `\n\n${inline(t).trim()}\n\n`);
  h = inline(h);
  h = h.replace(/<\/?(div|section|article)[^>]*>/gi, "\n");
  return decode(h).replace(/[ \t]+\n/g, (m) => (m.startsWith("  ") ? "  \n" : "\n")).replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

export async function importWxr(xml: string, opts: { overwrite: boolean; asDrafts: boolean; userId: string }): Promise<ImportReport> {
  const report: ImportReport = { created: 0, updated: 0, skipped: 0, drafted: 0, products: 0, redirects: 0, settings: 0, notes: [] };
  if (!/<rss[\s>]/i.test(xml) || !/wordpress\.org\/export/i.test(xml)) throw new Error("This doesn't look like a WordPress export (WXR) file.");
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);
  // Attachments: map id → url so featured images can be resolved.
  const attachments = new Map<string, string>();
  for (const it of items) {
    if (tagText(it, "wp:post_type") === "attachment") attachments.set(tagText(it, "wp:post_id"), tagText(it, "wp:attachment_url"));
  }
  const posts: ImportPost[] = [];
  let ignored = 0;
  for (const it of items) {
    const type = tagText(it, "wp:post_type");
    if (type !== "post" && type !== "page") { if (type !== "attachment") ignored++; continue; }
    const wpStatus = tagText(it, "wp:status");
    if (wpStatus === "trash" || wpStatus === "auto-draft" || wpStatus === "inherit") continue;
    const meta = new Map<string, string>();
    for (const m of it.matchAll(/<wp:postmeta>([\s\S]*?)<\/wp:postmeta>/gi)) meta.set(tagText(m[1], "wp:meta_key"), tagText(m[1], "wp:meta_value"));
    const cats = [...it.matchAll(/<category\b([^>]*)>([\s\S]*?)<\/category>/gi)].map((m) => ({
      domain: attrOf(m[1], "domain"), nicename: attrOf(m[1], "nicename"), name: (m[2].match(/<!\[CDATA\[([\s\S]*)\]\]>/)?.[1] ?? decode(m[2])).trim(),
    }));
    const firstCat = cats.find((c) => c.domain === "category" && c.nicename !== "uncategorized");
    const rmKw = (meta.get("rank_math_focus_keyword") || meta.get("_yoast_wpseo_focuskw") || "").split(",").map((k) => k.trim()).filter(Boolean);
    const date = tagText(it, "wp:post_date_gmt");
    posts.push({
      type: type as "post" | "page",
      slug: decodeURIComponent(tagText(it, "wp:post_name")) || tagText(it, "title"),
      title: decode(tagText(it, "title")),
      excerpt: tagText(it, "excerpt:encoded").replace(/<[^>]+>/g, "").trim(),
      body: htmlToMarkdown(tagText(it, "content:encoded")),
      coverImage: attachments.get(meta.get("_thumbnail_id") ?? "") ?? null,
      coverAlt: "",
      category: firstCat ? firstCat.nicename || firstCat.name : null,
      categoryName: firstCat?.name,
      tags: cats.filter((c) => c.domain === "post_tag").map((c) => c.name),
      author: null,
      seoTitle: meta.get("rank_math_title") || meta.get("_yoast_wpseo_title") || null,
      seoDescription: meta.get("rank_math_description") || meta.get("_yoast_wpseo_metadesc") || null,
      focusKeyword: rmKw[0] ?? null,
      secondaryKeywords: rmKw.slice(1).join(", ") || null,
      showToc: true,
      allowComments: tagText(it, "wp:comment_status") !== "closed",
      status: wpStatus === "publish" ? "published" : wpStatus === "pending" ? "pending" : "draft",
      publishedAt: date && !date.startsWith("0000") ? new Date(date.replace(" ", "T") + "Z").toISOString() : null,
    });
  }
  // Rank Math / Yoast titles can contain template variables; drop those.
  for (const p of posts) {
    if (p.seoTitle?.includes("%")) p.seoTitle = null;
    if (p.seoDescription?.includes("%")) p.seoDescription = null;
  }
  await importPosts(posts, opts, report, new Map());
  if (ignored) report.notes.push(`${ignored} item(s) of other types (menus, custom post types) were ignored.`);
  report.notes.push("Images stay at their original WordPress URLs. Upload them to the Media Library if that site is going away.");
  return report;
}

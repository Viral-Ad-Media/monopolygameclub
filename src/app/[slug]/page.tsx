import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PostCard } from "@/components/post-card";
import { AffiliateDisclosure, type AffiliateProductData } from "@/components/affiliate-product";
import { CommentForm } from "@/components/comment-form";
import { Breadcrumbs } from "@/components/blog/breadcrumbs";
import { ReadingProgress } from "@/components/blog/reading-progress";
import { ShareLinks } from "@/components/blog/share-links";
import { TocInline, TocSidebar } from "@/components/blog/toc";
import { ArticleBody, Prose, productIdsIn, renderArticle } from "@/components/prose";
import {
  getAllSlugs,
  getApprovedComments,
  getBySlug,
  getLatestPosts,
  getPostTags,
  getPostsInCategory,
  getProductsByIds,
} from "@/lib/content";
import { readingTime } from "@/lib/markdown";
import { followRedirect } from "@/lib/redirect-rules";
import { formatDate, site } from "@/lib/site";

export async function generateStaticParams() {
  const slugs = await getAllSlugs();
  // Cache Components requires at least one param. With an empty database,
  // prerender a slug that resolves to the 404 page; real slugs render on demand.
  if (slugs.length === 0) return [{ slug: "__empty" }];
  return slugs.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = await getBySlug(slug);
  if (!item) return {};
  if (item.kind === "post") {
    const p = item.post;
    return {
      title: { absolute: p.seoTitle || `${p.title} | ${site.name}` },
      description: p.seoDescription || p.excerpt,
      alternates: { canonical: `/${p.slug}` },
      openGraph: {
        type: "article",
        title: p.seoTitle || p.title,
        description: p.seoDescription || p.excerpt,
        url: `/${p.slug}`,
        publishedTime: p.publishedAt?.toISOString(),
        modifiedTime: p.updatedAt.toISOString(),
        section: item.category?.name,
        images: p.coverImage ? [{ url: p.coverImage, alt: p.coverAlt || p.title }] : undefined,
      },
      twitter: {
        card: "summary_large_image",
        title: p.seoTitle || p.title,
        description: p.seoDescription || p.excerpt,
        images: p.coverImage ? [p.coverImage] : undefined,
      },
    };
  }
  const c = item.category;
  return {
    title: `${c.name}: Rules, Strategy and Tips`,
    description: c.description,
    alternates: { canonical: `/${c.slug}` },
    openGraph: { images: c.coverImage ? [c.coverImage] : undefined },
  };
}

// Posts published from the admin after a build render on first visit, then get
// cached. Blocking (instead of streaming) also gives unknown slugs a real 404.
export const instant = false;

export default async function SlugPage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  // A redirect manager rule for this URL wins over a page with the same slug, as it did in the proxy.
  await followRedirect(`/${slug}`);
  const item = await getBySlug(slug);
  if (!item) notFound();
  if (item.kind === "post" && item.post.type === "page") return <PageView page={item.post} />;
  return item.kind === "post" ? (
    <PostView post={item.post} category={item.category} />
  ) : (
    <CategoryView category={item.category} />
  );
}

type Item = NonNullable<Awaited<ReturnType<typeof getBySlug>>>;
type PostItem = Extract<Item, { kind: "post" }>;

async function PostView({ post, category }: Pick<PostItem, "post" | "category">) {
  const { parts, toc } = renderArticle(post.body);
  const [products, tags, comments] = await Promise.all([
    loadProducts(productIdsIn(post.body)),
    getPostTags(post.id),
    getApprovedComments(post.id),
  ]);
  // `showToc` is the per-post TOC switch in the admin.
  const showToc = post.showToc && toc.length >= 3;

  const latest = await getLatestPosts(20);
  const related = latest.filter((p) => p.slug !== post.slug && p.categorySlug === category?.slug).slice(0, 3);
  const more =
    related.length >= 3
      ? related
      : [...related, ...latest.filter((p) => p.slug !== post.slug && !related.includes(p))].slice(0, 3);

  const url = `${site.url}/${post.slug}`;
  const accent = category?.color ?? "#d4001a";
  const minutes = readingTime(post.body);
  const published = post.publishedAt;
  const updated =
    published && post.updatedAt.getTime() - published.getTime() > 24 * 60 * 60 * 1000 ? post.updatedAt : null;
  const image = post.coverImage ? new URL(post.coverImage, site.url).toString() : undefined;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seoDescription || post.excerpt,
    image,
    datePublished: published?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    articleSection: category?.name,
    wordCount: post.body.split(/\s+/).filter(Boolean).length,
    timeRequired: `PT${minutes}M`,
    keywords: tags.length ? tags.map((t) => t.name).join(", ") : undefined,
    commentCount: comments.length,
    author: { "@type": "Organization", name: site.name, url: site.url },
    publisher: { "@type": "Organization", name: site.name, url: site.url },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };

  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Blog", href: "/blog" },
    ...(category ? [{ name: category.name, href: `/${category.slug}` }] : []),
    { name: post.title, href: `/${post.slug}` },
  ];

  return (
    <article id="article" style={{ "--accent": accent } as React.CSSProperties}>
      <ReadingProgress targetId="article-body" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      {/* ---------- Header ---------- */}
      <header className="relative overflow-hidden bg-ink text-white">
        <div className="board-grid absolute inset-0" aria-hidden />
        <div
          className="absolute -right-32 -top-32 size-96 rounded-full opacity-30 blur-3xl"
          style={{ background: accent }}
          aria-hidden
        />
        <div
          className={`relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-8 ${
            post.coverImage ? "md:grid-cols-[1.15fr_1fr]" : ""
          }`}
        >
          <div>
            <Breadcrumbs items={crumbs} className="text-white/75 [&_li:last-child_span]:max-w-[14rem] [&_li:last-child_span]:truncate [&_li:last-child_span]:inline-block [&_li:last-child_span]:align-bottom" />
            {category && (
              <Link
                href={`/${category.slug}`}
                className="mt-8 inline-block rounded-full border-2 border-white/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-[2px_2px_0_rgb(255_255_255/0.9)] transition hover:-translate-y-0.5"
                style={{ background: accent }}
              >
                {category.name}
              </Link>
            )}
            <h1 className="mt-5 font-display text-3xl leading-[1.08] sm:text-4xl lg:text-5xl">{post.title}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/80">{post.excerpt}</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/75">
              <span className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-lg bg-brand font-display text-white shadow-[0_3px_0_var(--color-brand-dark)]" aria-hidden>
                  ⚄
                </span>
                <span>
                  By <span className="font-semibold text-white">{site.name}</span>
                </span>
              </span>
              <span className="hidden h-4 w-px bg-white/25 sm:block" aria-hidden />
              <span>
                <time dateTime={published?.toISOString()}>{formatDate(published)}</time>
                {updated && (
                  <>
                    {" · Updated "}
                    <time dateTime={updated.toISOString()}>{formatDate(updated)}</time>
                  </>
                )}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 font-semibold text-white">{minutes} min read</span>
            </div>
          </div>
          {post.coverImage && (
            <div className="relative mx-auto w-full max-w-lg">
              <div className="absolute -inset-3 rotate-3 rounded-3xl" style={{ background: accent }} aria-hidden />
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-4 border-white">
                <Image
                  src={post.coverImage}
                  alt={post.coverAlt || post.title}
                  fill
                  priority
                  sizes="(min-width: 768px) 512px, 100vw"
                  className="object-cover"
                />
              </div>
            </div>
          )}
        </div>
        <div className="board-edge relative h-3" aria-hidden />
      </header>

      {/* ---------- Body ---------- */}
      <div
        className={`mx-auto grid gap-12 px-4 py-12 ${
          showToc ? "max-w-6xl lg:grid-cols-[17rem_minmax(0,1fr)]" : "max-w-3xl"
        }`}
      >
        {showToc && (
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-6">
              <TocSidebar items={toc} />
              <div>
                <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-muted">Share this guide</p>
                <ShareLinks url={url} title={post.title} />
              </div>
            </div>
          </aside>
        )}
        <div id="article-body" className="min-w-0 max-w-3xl">
          {showToc && <TocInline items={toc} />}
          {products.size > 0 && <AffiliateDisclosure />}
          <ArticleBody parts={parts} products={products} />

          {/* ---------- End of article ---------- */}
          <footer className="mt-14 space-y-8">
            {tags.length > 0 && (
              <ul className="flex flex-wrap items-center gap-2" aria-label="Tags">
                <li className="mr-1 text-xs font-bold uppercase tracking-wider text-muted">Tagged</li>
                {tags.map((t) => (
                  <li
                    key={t.slug}
                    className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-xs font-semibold shadow-[2px_2px_0_var(--color-ink)]"
                  >
                    #{t.name}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-col gap-3 border-y-2 border-ink py-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-display text-lg">Enjoyed this? Pass it on.</p>
              <ShareLinks url={url} title={post.title} />
            </div>
            {category && (
              <Link
                href={`/${category.slug}`}
                className="group grid overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[5px_5px_0_var(--color-ink)] transition hover:-translate-y-1 sm:grid-cols-[10rem_1fr]"
              >
                <span className="grid place-items-center p-5 text-center text-white" style={{ background: accent }}>
                  <span>
                    <span className="block text-[0.65rem] font-bold uppercase tracking-[0.2em] text-white/80">Title deed</span>
                    <span className="block font-display text-xl leading-tight">{category.name}</span>
                  </span>
                </span>
                <span className="block p-5">
                  <span className="block text-xs font-bold uppercase tracking-wider text-muted">Filed under {category.name}</span>
                  <span className="mt-1 block font-display text-xl">The complete {category.name} guide</span>
                  {category.tagline && <span className="mt-1 block text-sm text-muted">{category.tagline}</span>}
                  <span className="mt-3 inline-block text-sm font-bold text-brand transition group-hover:translate-x-1">
                    Rules, tips and every {category.name} article →
                  </span>
                </span>
              </Link>
            )}
          </footer>

          <Comments postId={post.id} comments={comments} />
        </div>
      </div>

      {more.length > 0 && (
        <section className="border-t-2 border-ink bg-board/60 py-14" aria-labelledby="more-heading">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 id="more-heading" className="font-display text-3xl">
                {related.length ? `More ${category?.name} guides` : "Keep reading"}
              </h2>
              <Link href="/blog" className="text-sm font-bold text-brand hover:underline">
                All guides →
              </Link>
            </div>
            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}

/** Affiliate products referenced by [product id=N] shortcodes, keyed by id. */
async function loadProducts(ids: number[]): Promise<Map<number, AffiliateProductData>> {
  if (!ids.length) return new Map();
  const rows = await getProductsByIds(ids);
  return new Map(rows.map((r) => [r.id, r]));
}

type CommentRow = Awaited<ReturnType<typeof getApprovedComments>>[number];

function CommentItem({ c, replies }: { c: CommentRow; replies: CommentRow[] }) {
  const name = c.authorUrl ? (
    <a href={c.authorUrl} rel="nofollow ugc noopener" target="_blank" className="hover:text-brand">
      {c.authorName}
    </a>
  ) : (
    c.authorName
  );
  return (
    <li id={`comment-${c.id}`} className="scroll-mt-24">
      <article className="rounded-2xl border-2 border-ink bg-paper p-5 shadow-[3px_3px_0_var(--color-ink)]">
        <header className="flex flex-wrap items-center gap-3">
          <span
            className="grid size-9 place-items-center rounded-lg font-display text-sm text-white"
            style={{ background: "var(--accent, var(--color-brand))" }}
            aria-hidden
          >
            {c.authorName.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <span className="font-semibold">{name}</span>
          <time dateTime={c.createdAt.toISOString()} className="text-xs text-muted">
            {formatDate(c.createdAt)}
          </time>
        </header>
        <p className="mt-3 whitespace-pre-line leading-relaxed">{c.content}</p>
      </article>
      {replies.length > 0 && (
        <ol className="mt-4 space-y-4 border-l-4 pl-5 sm:ml-6" style={{ borderColor: "var(--accent, var(--color-brand))" }}>
          {replies.map((r) => (
            <CommentItem key={r.id} c={r} replies={[]} />
          ))}
        </ol>
      )}
    </li>
  );
}

function Comments({ postId, comments }: { postId: number; comments: CommentRow[] }) {
  const ids = new Set(comments.map((c) => c.id));
  // One level of threading; replies to replies sit under the top-level comment.
  const rootOf = (c: CommentRow): number => {
    let cur = c;
    const byId = new Map(comments.map((x) => [x.id, x]));
    while (cur.parentId && ids.has(cur.parentId)) cur = byId.get(cur.parentId)!;
    return cur.id;
  };
  const top = comments.filter((c) => !c.parentId || !ids.has(c.parentId));
  const replies = new Map<number, CommentRow[]>();
  for (const c of comments) {
    if (top.includes(c)) continue;
    const r = rootOf(c);
    replies.set(r, [...(replies.get(r) ?? []), c]);
  }
  return (
    <section id="comments" className="mt-16 scroll-mt-24" aria-labelledby="comments-heading">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 id="comments-heading" className="font-display text-3xl">
          {comments.length ? `${comments.length} ${comments.length === 1 ? "comment" : "comments"}` : "Join the table talk"}
        </h2>
      </div>
      {top.length > 0 ? (
        <ol className="mb-10 space-y-5">
          {top.map((c) => (
            <CommentItem key={c.id} c={c} replies={replies.get(c.id) ?? []} />
          ))}
        </ol>
      ) : (
        <p className="mb-6 text-muted">No comments yet. Got a house rule or a winning move? Be the first to share it.</p>
      )}
      <div className="rounded-2xl border-2 border-ink bg-board p-5 shadow-[4px_4px_0_var(--color-ink)] sm:p-6">
        <p className="mb-4 font-display text-lg">Leave a comment</p>
        {/* The form stamps the render time (spam check), so it renders in the browser. */}
        <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-white/60" aria-hidden />}>
          <CommentForm postId={postId} />
        </Suspense>
      </div>
    </section>
  );
}

/** A standalone page (About, Contact…) created in the admin: no blog chrome. */
async function PageView({ page }: { page: PostItem["post"] }) {
  const { parts } = renderArticle(page.body);
  const products = await loadProducts(productIdsIn(page.body));
  return (
    <article>
      <header className="relative overflow-hidden bg-ink text-white">
        <div className="board-grid absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-3xl px-4 pb-12 pt-8">
          <Breadcrumbs
            items={[
              { name: "Home", href: "/" },
              { name: page.title, href: `/${page.slug}` },
            ]}
            className="text-white/75"
          />
          <h1 className="mt-8 font-display text-4xl leading-tight sm:text-5xl">{page.title}</h1>
          {page.excerpt && <p className="mt-4 max-w-2xl text-lg text-white/80">{page.excerpt}</p>}
        </div>
        <div className="board-edge relative h-3" aria-hidden />
      </header>
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ArticleBody parts={parts} products={products} />
      </div>
    </article>
  );
}

async function CategoryView({ category }: { category: Extract<Item, { kind: "category" }>["category"] }) {
  const posts = await getPostsInCategory(category.id);
  return (
    <div>
      <header className="border-b-4 border-ink text-white" style={{ background: category.color }}>
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/80">Game guide</p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">{category.name}</h1>
            <p className="mt-4 max-w-xl text-lg text-white/90">{category.tagline}</p>
          </div>
          {category.coverImage && (
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-4 border-ink">
              <Image src={category.coverImage} alt={`${category.name} board game`} fill priority sizes="(min-width: 768px) 460px, 100vw" className="object-cover" />
            </div>
          )}
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Prose markdown={category.body} />
      </div>
      {posts.length > 0 && (
        <section className="mx-auto max-w-6xl px-4">
          <h2 className="mb-6 font-display text-2xl">{category.name} articles</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => <PostCard key={p.slug} post={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}

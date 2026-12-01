import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/blog/breadcrumbs";
import { PostBrowser } from "@/components/blog/post-browser";
import { getCategories, getLatestPosts, type PostListItem } from "@/lib/content";
import { formatDate, site } from "@/lib/site";

const title = "Board Game Blog: Rules, Strategy and Winning Tips";
const description =
  "Guides that help you win: official rules, real strategy and the history behind Monopoly, chess, Catan, Scrabble and more. New guides added regularly.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  openGraph: { title, description, url: "/blog", type: "website", images: ["/images/hero-board-game.jpg"] },
};

export default async function BlogPage() {
  const [posts, categories] = await Promise.all([getLatestPosts(), getCategories()]);
  const [lead, ...rest] = posts;
  const picks = rest.slice(0, 2);

  const counts = new Map<string, number>();
  for (const p of posts) if (p.categorySlug) counts.set(p.categorySlug, (counts.get(p.categorySlug) ?? 0) + 1);
  const withPosts = categories
    .filter((c) => counts.has(c.slug))
    .map((c) => ({ slug: c.slug, name: c.name, color: c.color, count: counts.get(c.slug)! }));

  // A "start here" card for newcomers: the official rules guide if it exists.
  const starter = posts.find((p) => p.slug === "official-monopoly-rules-explained") ?? rest[2] ?? lead;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: `${site.name} Blog`,
    description,
    url: `${site.url}/blog`,
    publisher: { "@type": "Organization", name: site.name, url: site.url },
    blogPost: posts.slice(0, 20).map((p) => ({
      "@type": "BlogPosting",
      headline: p.title,
      url: `${site.url}/${p.slug}`,
      datePublished: p.publishedAt?.toISOString(),
      image: p.coverImage ? new URL(p.coverImage, site.url).toString() : undefined,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* ---------- Masthead ---------- */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="board-grid absolute inset-0" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-10 md:grid-cols-[1.25fr_1fr] md:pb-20">
          <div>
            <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Blog", href: "/blog" }]} className="text-white/80" />
            <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-gold">
              <span className="size-1.5 rounded-full bg-gold" aria-hidden /> The Game Club Journal
            </p>
            <h1 className="mt-5 font-display text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
              Stop losing on <span className="relative whitespace-nowrap text-gold">game night.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              Official rules, smart strategy and the stories behind the world&apos;s favourite board games. Written to
              settle arguments and win games.
            </p>
            <dl className="mt-8 flex flex-wrap gap-3 text-sm">
              {[
                [String(posts.length), posts.length === 1 ? "guide" : "guides"],
                [String(withPosts.length), withPosts.length === 1 ? "game covered" : "games covered"],
                [lead ? formatDate(lead.publishedAt) : "Soon", "latest update"],
              ].map(([n, label]) => (
                <div key={label} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5">
                  <dt className="sr-only">{label}</dt>
                  <dd>
                    <span className="font-display text-lg text-white">{n}</span>{" "}
                    <span className="text-white/60">{label}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Chance and Community Chest style cards pointing at the newest and the starter guide. */}
          {lead && (
            <div className="relative mx-auto hidden h-80 w-full max-w-md md:block" aria-label="Quick picks">
              <PlayingCard
                post={starter}
                kicker="Community Chest"
                line="New here? Start with this guide."
                className="left-0 top-12 -rotate-6 bg-gold text-ink"
              />
              <PlayingCard
                post={lead}
                kicker="Chance"
                line="Advance to the newest guide."
                className="right-0 top-0 rotate-3 bg-[#f28c28] text-ink"
              />
            </div>
          )}
        </div>
        <div className="board-edge relative h-3" aria-hidden />
      </section>

      {/* ---------- Featured + picks ---------- */}
      {lead && (
        <section className="mx-auto max-w-6xl px-4 pt-14" aria-labelledby="featured-heading">
          <h2 id="featured-heading" className="sr-only">Featured guides</h2>
          <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
            <FeaturedCard post={lead} />
            <div className="grid content-start gap-6">
              <p className="font-display text-sm uppercase tracking-[0.2em] text-muted">Fresh off the board</p>
              {picks.map((p) => (
                <CompactCard key={p.slug} post={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- All guides ---------- */}
      {posts.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="all-heading">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 id="all-heading" className="font-display text-3xl">Every guide</h2>
            <p className="text-sm text-muted">Pick a game or search to narrow it down.</p>
          </div>
          <PostBrowser posts={posts} categories={withPosts} skip={1 + picks.length} />
        </section>
      ) : (
        <section className="mx-auto max-w-3xl px-4 py-20 text-center">
          <p className="font-display text-2xl">The first guides are on their way.</p>
        </section>
      )}

      {/* ---------- Browse by game ---------- */}
      <section className="mx-auto max-w-6xl px-4 pt-20" aria-labelledby="games-heading">
        <div className="overflow-hidden rounded-3xl border-2 border-ink bg-paper shadow-[6px_6px_0_var(--color-ink)]">
          <div className="board-edge h-2" aria-hidden />
          <div className="p-6 md:p-10">
            <h2 id="games-heading" className="font-display text-3xl">Browse by game</h2>
            <p className="mt-2 max-w-xl text-muted">Each game has its own rules guide, plus every article we&apos;ve written about it.</p>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/${c.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-xl border-2 border-ink transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_var(--color-ink)]"
                  >
                    <span className="block px-3 py-2 font-display text-sm leading-tight text-white" style={{ background: c.color }}>
                      {c.name}
                    </span>
                    <span className="flex flex-1 items-center justify-between gap-2 bg-cream px-3 py-2 text-xs font-semibold text-muted">
                      {counts.get(c.slug) ? `${counts.get(c.slug)} ${counts.get(c.slug) === 1 ? "guide" : "guides"}` : "Rules guide"}
                      <span className="text-ink transition group-hover:translate-x-0.5" aria-hidden>→</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}

function PlayingCard({ post, kicker, line, className }: { post: PostListItem; kicker: string; line: string; className: string }) {
  return (
    <Link
      href={`/${post.slug}`}
      className={`absolute flex h-64 w-52 flex-col rounded-2xl border-4 border-ink p-5 shadow-[6px_6px_0_rgb(0_0_0/0.45)] transition duration-300 hover:z-10 hover:-translate-y-2 hover:rotate-0 ${className}`}
    >
      <span className="font-display text-xs uppercase tracking-[0.25em]">{kicker}</span>
      <span className="mt-1 text-sm font-semibold opacity-80">{line}</span>
      <span className="mt-auto line-clamp-4 font-display text-lg leading-tight">{post.title}</span>
      <span className="mt-3 text-xs font-bold uppercase tracking-wider">Read it →</span>
    </Link>
  );
}

function FeaturedCard({ post }: { post: PostListItem }) {
  const color = post.categoryColor ?? "var(--color-brand)";
  return (
    <article className="group relative overflow-hidden rounded-3xl border-2 border-ink bg-paper shadow-[6px_6px_0_var(--color-ink)] transition hover:-translate-y-1 hover:shadow-[8px_10px_0_var(--color-ink)]">
      <div className="relative aspect-[16/9] overflow-hidden border-b-2 border-ink">
        {post.coverImage && (
          <Image
            src={post.coverImage}
            alt={post.coverAlt || post.title}
            fill
            priority
            sizes="(min-width: 1024px) 680px, 100vw"
            className="object-cover transition duration-700 group-hover:scale-105"
          />
        )}
        <span className="absolute left-4 top-4 rounded-full border-2 border-ink bg-gold px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink shadow-[2px_2px_0_var(--color-ink)]">
          ★ Featured guide
        </span>
      </div>
      <div className="h-2" style={{ background: color }} aria-hidden />
      <div className="space-y-3 p-6 md:p-8">
        <p className="text-xs font-bold uppercase tracking-wider" style={{ color }}>
          {post.categoryName} · <time dateTime={post.publishedAt?.toISOString()}>{formatDate(post.publishedAt)}</time>
        </p>
        <h3 className="font-display text-3xl leading-tight md:text-4xl">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-brand">
            {post.title}
          </Link>
        </h3>
        <p className="max-w-2xl text-lg leading-relaxed text-muted">{post.excerpt}</p>
        <p className="pt-1 font-bold text-brand">Read the guide →</p>
      </div>
    </article>
  );
}

function CompactCard({ post }: { post: PostListItem }) {
  const color = post.categoryColor ?? "var(--color-brand)";
  return (
    <article className="group relative grid grid-cols-[7.5rem_1fr] overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[4px_4px_0_var(--color-ink)] transition hover:-translate-y-1 hover:shadow-[6px_8px_0_var(--color-ink)] sm:grid-cols-[10rem_1fr]">
      <div className="relative border-r-2 border-ink bg-board">
        {post.coverImage && (
          <Image src={post.coverImage} alt={post.coverAlt || post.title} fill sizes="160px" className="object-cover transition duration-500 group-hover:scale-105" />
        )}
      </div>
      <div className="flex flex-col gap-2 border-l-8 p-4" style={{ borderLeftColor: color }}>
        <p className="text-[0.7rem] font-bold uppercase tracking-wider" style={{ color }}>
          {post.categoryName}
        </p>
        <h3 className="font-display text-lg leading-tight">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-brand">
            {post.title}
          </Link>
        </h3>
        <p className="line-clamp-2 text-sm text-muted">{post.excerpt}</p>
      </div>
    </article>
  );
}

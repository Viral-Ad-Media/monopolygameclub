import Image from "next/image";
import Link from "next/link";
import type { PostListItem } from "@/lib/content";
import { formatDate } from "@/lib/site";

/** Article card styled like a property card: colour band, bold border, offset shadow. */
export function PostCard({
  post,
  priority = false,
  headingLevel = 3,
}: {
  post: PostListItem;
  priority?: boolean;
  headingLevel?: 2 | 3;
}) {
  const H = `h${headingLevel}` as const;
  const color = post.categoryColor ?? "var(--color-brand)";
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[4px_4px_0_var(--color-ink)] transition duration-200 hover:-translate-y-1 hover:shadow-[6px_8px_0_var(--color-ink)]">
      <div className="relative aspect-[16/10] overflow-hidden border-b-2 border-ink bg-board">
        {post.coverImage && (
          <Image
            src={post.coverImage}
            alt={post.coverAlt || post.title}
            fill
            sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-500 group-hover:scale-105"
            priority={priority}
          />
        )}
        {post.categoryName && (
          <span
            className="absolute left-3 top-3 rounded-full border-2 border-ink px-3 py-0.5 text-[0.7rem] font-bold uppercase tracking-wider text-white shadow-[2px_2px_0_var(--color-ink)]"
            style={{ background: color }}
          >
            {post.categoryName}
          </span>
        )}
      </div>
      <div className="h-1.5" style={{ background: color }} aria-hidden />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <H className="font-display text-xl leading-tight">
          {/* The stretched link makes the whole card clickable with one tab stop. */}
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-brand">
            {post.title}
          </Link>
        </H>
        <p className="line-clamp-3 text-sm leading-relaxed text-muted">{post.excerpt}</p>
        <div className="mt-auto flex items-center justify-between pt-2 text-xs font-semibold uppercase tracking-wider text-muted">
          <time dateTime={post.publishedAt?.toISOString()}>{formatDate(post.publishedAt)}</time>
          <span className="text-brand transition group-hover:translate-x-1" aria-hidden>
            Read →
          </span>
        </div>
      </div>
    </article>
  );
}

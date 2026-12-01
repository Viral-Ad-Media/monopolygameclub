"use client";

import { useMemo, useState } from "react";
import { PostCard } from "@/components/post-card";
import type { PostListItem } from "@/lib/content";

type Cat = { slug: string; name: string; color: string; count: number };

/**
 * Filterable grid of every guide. All cards are in the server HTML, so search
 * engines see every link; filtering only hides cards in the browser.
 */
export function PostBrowser({ posts, categories, skip }: { posts: PostListItem[]; categories: Cat[]; skip: number }) {
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const filtering = cat !== null || q.trim() !== "";

  const shown = useMemo(() => {
    if (!filtering) return posts.slice(skip);
    const needle = q.trim().toLowerCase();
    return posts.filter(
      (p) =>
        (!cat || p.categorySlug === cat) &&
        (!needle || `${p.title} ${p.excerpt} ${p.categoryName ?? ""}`.toLowerCase().includes(needle)),
    );
  }, [posts, cat, q, filtering, skip]);

  const chip = (on: boolean) =>
    `rounded-full border-2 border-ink px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
      on ? "bg-ink text-white shadow-none" : "bg-paper shadow-[2px_2px_0_var(--color-ink)] hover:-translate-y-0.5"
    }`;

  return (
    <div>
      <div className="flex flex-col gap-4 rounded-2xl border-2 border-ink bg-board p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by game">
          <button type="button" className={chip(cat === null)} aria-pressed={cat === null} onClick={() => setCat(null)}>
            All games
          </button>
          {categories.map((c) => (
            <button
              key={c.slug}
              type="button"
              className={chip(cat === c.slug)}
              aria-pressed={cat === c.slug}
              onClick={() => setCat(cat === c.slug ? null : c.slug)}
            >
              <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: c.color }} aria-hidden />
              {c.name} <span className="opacity-60">{c.count}</span>
            </button>
          ))}
        </div>
        <label className="relative block md:w-64">
          <span className="sr-only">Search guides</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search guides…"
            className="w-full rounded-lg border-2 border-ink bg-paper px-3 py-2 text-sm outline-none focus:shadow-[3px_3px_0_var(--color-ink)]"
          />
        </label>
      </div>

      <p className="mt-6 text-sm font-semibold text-muted" aria-live="polite">
        {filtering ? `${shown.length} ${shown.length === 1 ? "guide" : "guides"} found` : `${shown.length} more guides`}
      </p>

      {shown.length > 0 ? (
        <div className="mt-4 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <PostCard key={p.slug} post={p} />
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border-2 border-dashed border-ink/40 p-10 text-center">
          <p className="font-display text-xl">Go back three spaces.</p>
          <p className="mt-1 text-muted">No guides match that yet. Try another game or search term.</p>
        </div>
      )}
    </div>
  );
}

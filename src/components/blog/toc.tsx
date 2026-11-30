"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/markdown";

function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const onScroll = () => {
      // The last heading that has scrolled above 30% of the viewport.
      const line = window.innerHeight * 0.3;
      let current: string | null = null;
      for (const el of els) if (el.getBoundingClientRect().top < line) current = el.id;
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ids]);
  return active;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

/** Heading text arrives HTML-escaped; also drop a leading "1." since we number items. */
function label(text: string) {
  return text
    .replace(/&(#\d+|[a-z]+);/gi, (m, e: string) =>
      ENTITIES[e.toLowerCase()] ?? (e.startsWith("#") ? String.fromCharCode(Number(e.slice(1))) : m),
    )
    .replace(/^\d+[.)]\s+/, "");
}

function List({ items, active }: { items: TocItem[]; active: string | null }) {
  return (
    <ol className="space-y-0.5 text-sm">
      {items.map((t, i) => {
        const on = t.id === active;
        return (
          <li key={t.id}>
            <a
              href={`#${t.id}`}
              aria-current={on ? "location" : undefined}
              className={`flex gap-3 rounded-lg px-2 py-1.5 leading-snug transition ${
                on ? "bg-ink text-white" : "text-muted hover:bg-cream hover:text-ink"
              }`}
            >
              <span
                className={`grid size-5 shrink-0 place-items-center rounded text-[0.65rem] font-bold ${
                  on ? "bg-white text-ink" : "text-white"
                }`}
                style={on ? undefined : { background: "var(--accent, var(--color-brand))" }}
              >
                {i + 1}
              </span>
              <span>{label(t.text)}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/** Sticky sidebar table of contents that tracks the section being read. */
export function TocSidebar({ items }: { items: TocItem[] }) {
  const ids = items.map((i) => i.id);
  const active = useActiveHeading(ids);
  const idx = active ? ids.indexOf(active) + 1 : 0;
  return (
    <nav aria-label="Table of contents" className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[4px_4px_0_var(--color-ink)]">
      <div className="mb-3 flex items-center justify-between px-2">
        <p className="font-display text-sm uppercase tracking-wider">In this guide</p>
        <p className="text-xs font-semibold text-muted">
          {idx}/{items.length}
        </p>
      </div>
      <div className="mx-2 mb-3 h-1 overflow-hidden rounded-full bg-line" aria-hidden>
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{ width: `${(idx / items.length) * 100}%`, background: "var(--accent, var(--color-brand))" }}
        />
      </div>
      <List items={items} active={active} />
    </nav>
  );
}

/** Collapsible table of contents shown above the article on small screens. */
export function TocInline({ items }: { items: TocItem[] }) {
  return (
    <details className="group mb-8 rounded-2xl border-2 border-ink bg-paper shadow-[4px_4px_0_var(--color-ink)] lg:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-display text-sm uppercase tracking-wider [&::-webkit-details-marker]:hidden">
        In this guide · {items.length} sections
        <span className="text-lg transition group-open:rotate-45" aria-hidden>
          +
        </span>
      </summary>
      <div className="border-t border-line px-3 pb-4 pt-3">
        <List items={items} active={null} />
      </div>
    </details>
  );
}

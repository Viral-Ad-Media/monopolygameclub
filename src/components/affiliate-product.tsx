import Image from "next/image";

/**
 * Mirrors the affiliate_product table from the admin. Kept as a local type so
 * this component also works in the admin preview with unsaved form values.
 */
export type AffiliateProductData = {
  id?: number;
  name: string;
  imageUrl: string | null;
  imageAlt?: string | null;
  productUrl: string;
  price?: string | null;
  badge?: string | null;
  description?: string | null;
  buttonLabel?: string | null;
  rating?: number | null;
  layout?: string | null; // "card" | "horizontal" | "compact"
  accentColor?: string | null;
};

const linkProps = { target: "_blank", rel: "sponsored nofollow noopener" } as const;

function Stars({ rating }: { rating: number }) {
  const r = Math.max(0, Math.min(5, rating));
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink" aria-label={`Rated ${r.toFixed(1)} out of 5`}>
      <span className="relative inline-block leading-none tracking-[0.1em]" aria-hidden>
        <span className="text-line">★★★★★</span>
        <span className="absolute inset-0 overflow-hidden whitespace-nowrap text-gold" style={{ width: `${(r / 5) * 100}%` }}>
          ★★★★★
        </span>
      </span>
      {r.toFixed(1)}
    </span>
  );
}

function ProductImage({ p, sizes, className }: { p: AffiliateProductData; sizes: string; className: string }) {
  if (!p.imageUrl) return null;
  return (
    <a href={p.productUrl} {...linkProps} className={`relative block overflow-hidden bg-white ${className}`} tabIndex={-1}>
      <Image src={p.imageUrl} alt={p.imageAlt || p.name} fill sizes={sizes} className="object-contain p-3 transition duration-300 hover:scale-105" />
    </a>
  );
}

function Cta({ p, full = false }: { p: AffiliateProductData; full?: boolean }) {
  return (
    <a
      href={p.productUrl}
      {...linkProps}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border-2 border-ink px-5 py-2.5 text-sm font-bold text-white shadow-[3px_3px_0_var(--color-ink)] transition hover:-translate-y-0.5 hover:shadow-[4px_5px_0_var(--color-ink)] ${full ? "w-full" : ""}`}
      style={{ background: "var(--product-accent)" }}
    >
      {p.buttonLabel || "Check price"}
      <span aria-hidden>↗</span>
    </a>
  );
}

/** An affiliate product box, in one of three layouts chosen in the admin. */
export function AffiliateProductCard({ product: p }: { product: AffiliateProductData }) {
  const layout = p.layout === "card" || p.layout === "compact" ? p.layout : "horizontal";
  const style = { "--product-accent": p.accentColor || "#d4001a" } as React.CSSProperties;
  const badge = p.badge && (
    <span
      className="absolute left-0 top-3 z-10 rounded-r-full px-3 py-1 text-[0.7rem] font-bold uppercase tracking-wider text-white"
      style={{ background: "var(--product-accent)" }}
    >
      {p.badge}
    </span>
  );

  if (layout === "compact") {
    return (
      <aside style={style} className="not-prose my-6 flex items-center gap-4 rounded-xl border-2 border-ink bg-paper p-3 shadow-[3px_3px_0_var(--color-ink)]">
        <ProductImage p={p} sizes="80px" className="size-20 shrink-0 rounded-lg border border-line" />
        <div className="min-w-0 flex-1">
          {p.badge && (
            <p className="text-[0.65rem] font-bold uppercase tracking-wider" style={{ color: "var(--product-accent)" }}>
              {p.badge}
            </p>
          )}
          <p className="truncate font-display text-base">{p.name}</p>
          <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
            {p.price && <span className="font-bold text-ink">{p.price}</span>}
            {p.rating != null && <Stars rating={p.rating} />}
          </div>
        </div>
        <Cta p={p} />
      </aside>
    );
  }

  if (layout === "card") {
    return (
      <aside style={style} className="not-prose relative mx-auto my-8 max-w-sm overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[5px_5px_0_var(--color-ink)]">
        {badge}
        <ProductImage p={p} sizes="384px" className="aspect-square border-b-2 border-ink" />
        <div className="space-y-3 p-5">
          <p className="font-display text-xl leading-tight">{p.name}</p>
          {p.rating != null && <Stars rating={p.rating} />}
          {p.description && <p className="text-sm leading-relaxed text-muted">{p.description}</p>}
          {p.price && <p className="font-display text-2xl">{p.price}</p>}
          <Cta p={p} full />
        </div>
      </aside>
    );
  }

  return (
    <aside style={style} className="not-prose relative my-8 grid overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[5px_5px_0_var(--color-ink)] sm:grid-cols-[13rem_1fr]">
      {badge}
      <ProductImage p={p} sizes="(min-width: 640px) 208px, 100vw" className="aspect-square border-b-2 border-ink sm:aspect-auto sm:border-b-0 sm:border-r-2" />
      <div className="flex flex-col gap-3 p-5">
        <p className="font-display text-xl leading-tight">{p.name}</p>
        {p.rating != null && <Stars rating={p.rating} />}
        {p.description && <p className="text-sm leading-relaxed text-muted">{p.description}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-4 pt-1">
          {p.price && <span className="font-display text-2xl">{p.price}</span>}
          <Cta p={p} />
        </div>
      </div>
    </aside>
  );
}

export function AffiliateDisclosure() {
  return (
    <p className="mb-8 rounded-lg border border-dashed border-line bg-paper px-4 py-2 text-xs text-muted">
      This guide contains affiliate links. If you buy through them we may earn a small commission, at no extra cost to you.
    </p>
  );
}

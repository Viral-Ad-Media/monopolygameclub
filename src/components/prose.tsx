import { Fragment } from "react";
import { renderMarkdown } from "@/lib/markdown";
import { AffiliateProductCard, type AffiliateProductData } from "./affiliate-product";

export function Prose({ markdown }: { markdown: string }) {
  const { html } = renderMarkdown(markdown);
  return (
    <div
      className="prose prose-lg prose-game max-w-none prose-a:font-semibold prose-img:mx-auto"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/* ---------- Article body with affiliate product shortcodes ---------- */

// `[product id=12]` on a line of its own places an affiliate product box.
const PRODUCT_LINE = /^[ \t]*\[product\s+id=["']?(\d+)["']?\s*\][ \t]*$/gim;
const MARKER = (id: string) => `MGCPRODUCT${id}MGC`;
const MARKER_P = /<p>MGCPRODUCT(\d+)MGC<\/p>/g;

/** Product ids referenced by shortcodes in a markdown body, in order. */
export function productIdsIn(md: string) {
  return [...md.matchAll(PRODUCT_LINE)].map((m) => Number(m[1]));
}

/**
 * Renders the whole body in one pass (so heading ids match the table of
 * contents), with each product shortcode swapped for a marker paragraph, then
 * splits the HTML at the markers and drops in the product boxes.
 */
export function renderArticle(md: string) {
  const prepared = md.replace(PRODUCT_LINE, (_, id: string) => `\n\n${MARKER(id)}\n\n`);
  const { html, toc } = renderMarkdown(prepared);
  const parts = html.split(MARKER_P); // [html, id, html, id, html, ...]
  return { parts, toc };
}

export function ArticleBody({
  parts,
  products,
}: {
  parts: string[];
  products: Map<number, AffiliateProductData>;
}) {
  return (
    <div className="prose prose-lg prose-game prose-article max-w-none prose-a:font-semibold prose-img:mx-auto">
      {parts.map((chunk, i) => {
        if (i % 2 === 1) {
          const product = products.get(Number(chunk));
          return product ? <AffiliateProductCard key={i} product={product} /> : null;
        }
        // `display: contents` keeps prose spacing rules working across chunks.
        return chunk.trim() ? (
          <Fragment key={i}>
            <div className="contents" dangerouslySetInnerHTML={{ __html: chunk }} />
          </Fragment>
        ) : null;
      })}
    </div>
  );
}

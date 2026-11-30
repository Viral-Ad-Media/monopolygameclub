import { Marked } from "marked";
import sanitizeHtml from "sanitize-html";

export type TocItem = { id: string; text: string };

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

const attr = (raw: string, name: string) =>
  raw.match(new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)'|([^\\s\\]]+))`, "i"))?.slice(1).find((v) => v !== undefined) ?? "";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const safeUrl = (u: string) => (/^(https?:\/\/|\/|#|mailto:)/i.test(u.trim()) ? u.trim() : "#");

function embedHtml(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (yt) return `<div class="mgc-embed"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="YouTube video" loading="lazy" allowfullscreen></iframe></div>`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return `<div class="mgc-embed"><iframe src="https://player.vimeo.com/video/${vm[1]}" title="Vimeo video" loading="lazy" allowfullscreen></iframe></div>`;
  return "";
}

/**
 * Expands block shortcodes written by the admin editor:
 *   [gallery columns=3] ...images... [/gallery]
 *   [columns] [column] ... [column] ... [/columns]
 *   [button url="..." label="..." style="primary|outline" align="left|center|right"]
 *   [embed url="https://youtube.com/..."]
 * [product id=N] lines are left alone (the post page swaps them for product cards).
 */
function expandShortcodes(md: string, blocks: string[]) {
  const hold = (html: string) => `\n\nMGCBLOCK${blocks.push(html) - 1}\n\n`;
  let out = md.replace(/^\[gallery([^\]]*)\]\s*\n([\s\S]*?)\n\[\/gallery\]\s*$/gim, (_, a: string, inner: string) => {
    const cols = Math.min(6, Math.max(1, Number(attr(a, "columns")) || 3));
    return hold(`<div class="mgc-gallery mgc-cols-${cols}">${renderMarkdown(inner).html}</div>`);
  });
  out = out.replace(/^\[columns([^\]]*)\]\s*\n([\s\S]*?)\n\[\/columns\]\s*$/gim, (_, _a: string, inner: string) => {
    const cols = inner.split(/^\[column\]\s*$/im).map((c) => c.trim()).filter(Boolean);
    return hold(`<div class="mgc-columns mgc-cols-${Math.min(4, cols.length)}">${cols.map((c) => `<div class="mgc-column">${renderMarkdown(c).html}</div>`).join("")}</div>`);
  });
  out = out.replace(/^\[button([^\]]*)\]\s*$/gim, (_, a: string) => {
    const style = attr(a, "style") === "outline" ? "outline" : "primary";
    const align = ["center", "right"].includes(attr(a, "align")) ? attr(a, "align") : "left";
    const href = safeUrl(attr(a, "url"));
    const ext = /^https?:/i.test(href);
    const rel = attr(a, "rel") || (ext ? "noopener" : "");
    return hold(`<p class="mgc-buttons mgc-align-${align}"><a class="mgc-button mgc-button-${style}" href="${escapeHtml(href)}"${ext ? ` target="_blank"` : ""}${rel ? ` rel="${escapeHtml(rel)}"` : ""}>${escapeHtml(attr(a, "label") || "Learn more")}</a></p>`);
  });
  out = out.replace(/^\[embed([^\]]*)\]\s*$/gim, (m, a: string) => {
    const html = embedHtml(attr(a, "url"));
    return html ? hold(html) : m;
  });
  return out;
}

/** Renders trusted-editor markdown to sanitized HTML, with ids on h2/h3. */
export function renderMarkdown(md: string): { html: string; toc: TocItem[] } {
  const blocks: string[] = [];
  md = expandShortcodes(md, blocks);
  const toc: TocItem[] = [];
  const seen = new Map<string, number>();
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const plain = text.replace(/<[^>]+>/g, "");
        let id = slugify(plain) || "section";
        const n = seen.get(id) ?? 0;
        seen.set(id, n + 1);
        if (n) id = `${id}-${n}`;
        if (depth === 2) toc.push({ id, text: plain });
        return `<h${depth} id="${id}">${text}</h${depth}>\n`;
      },
    },
  });
  const raw = (marked.parse(md, { async: false }) as string).replace(
    /<p>MGCBLOCK(\d+)<\/p>/g,
    (_, i) => blocks[Number(i)] ?? "",
  );
  const html = sanitizeHtml(raw, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "iframe", "figure", "figcaption"]),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      "*": ["id", "class"],
      iframe: ["src", "title", "loading", "allowfullscreen"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      a: ["href", "title", "target", "rel"],
      th: ["align"],
      td: ["align"],
    },
    allowedIframeHostnames: ["www.youtube-nocookie.com", "player.vimeo.com"],
    transformTags: {
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, loading: "lazy" },
      }),
    },
  });
  return { html, toc };
}

export function readingTime(md: string) {
  const words = md.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/**
 * The editor works on blocks; articles are stored as Markdown (plus a few
 * shortcodes for blocks Markdown can't express). These functions convert
 * between the two, so the public site keeps rendering plain Markdown.
 */
import { Lexer, type Token, type Tokens } from "marked";

export type GalleryImage = { src: string; alt: string };

export type Block =
  | { id: string; type: "paragraph"; text: string }
  | { id: string; type: "heading"; level: 2 | 3 | 4; text: string }
  | { id: string; type: "list"; ordered: boolean; items: string[] }
  | { id: string; type: "quote"; text: string }
  | { id: string; type: "image"; src: string; alt: string; caption: string; link: string }
  | { id: string; type: "gallery"; columns: number; images: GalleryImage[] }
  | { id: string; type: "columns"; cols: string[] }
  | { id: string; type: "button"; url: string; label: string; style: "primary" | "outline"; align: "left" | "center" | "right"; sponsored: boolean }
  | { id: string; type: "product"; productId: number }
  | { id: string; type: "embed"; url: string }
  | { id: string; type: "code"; lang: string; text: string }
  | { id: string; type: "separator" }
  | { id: string; type: "raw"; text: string };

export type BlockType = Block["type"];

let counter = 0;
export const newId = () => `b${Date.now().toString(36)}${(counter++).toString(36)}`;

export function emptyBlock(type: BlockType): Block {
  const id = newId();
  switch (type) {
    case "paragraph": return { id, type, text: "" };
    case "heading": return { id, type, level: 2, text: "" };
    case "list": return { id, type, ordered: false, items: [""] };
    case "quote": return { id, type, text: "" };
    case "image": return { id, type, src: "", alt: "", caption: "", link: "" };
    case "gallery": return { id, type, columns: 3, images: [] };
    case "columns": return { id, type, cols: ["", ""] };
    case "button": return { id, type, url: "", label: "Learn more", style: "primary", align: "left", sponsored: false };
    case "product": return { id, type, productId: 0 };
    case "embed": return { id, type, url: "" };
    case "code": return { id, type, lang: "", text: "" };
    case "separator": return { id, type };
    case "raw": return { id, type, text: "" };
  }
}

const attr = (raw: string, name: string) =>
  raw.match(new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)'|([^\\s\\]]+))`, "i"))?.slice(1).find((v) => v !== undefined) ?? "";

const IMG_ONLY = /^!\[([^\]]*)\]\(\s*(\S+?)(?:\s+"([^"]*)")?\s*\)$/;
const LINKED_IMG = /^\[!\[([^\]]*)\]\(\s*(\S+?)(?:\s+"([^"]*)")?\s*\)\]\(\s*(\S+?)\s*\)$/;

function parseImages(md: string): GalleryImage[] {
  return [...md.matchAll(/!\[([^\]]*)\]\(\s*(\S+?)(?:\s+"[^"]*")?\s*\)/g)].map((m) => ({ alt: m[1], src: m[2] }));
}

function fromTokens(tokens: Token[], out: Block[]) {
  for (const t of tokens) {
    const id = newId();
    switch (t.type) {
      case "space":
        break;
      case "heading": {
        const h = t as Tokens.Heading;
        out.push({ id, type: "heading", level: Math.min(4, Math.max(2, h.depth)) as 2 | 3 | 4, text: h.text });
        break;
      }
      case "paragraph": {
        const text = (t as Tokens.Paragraph).text.trim();
        const img = text.match(IMG_ONLY);
        const linked = text.match(LINKED_IMG);
        if (img) out.push({ id, type: "image", alt: img[1], src: img[2], caption: img[3] ?? "", link: "" });
        else if (linked) out.push({ id, type: "image", alt: linked[1], src: linked[2], caption: linked[3] ?? "", link: linked[4] });
        else out.push({ id, type: "paragraph", text });
        break;
      }
      case "list": {
        const l = t as Tokens.List;
        const nested = l.items.some((i) => i.task || i.tokens.some((x) => x.type === "list"));
        if (nested) out.push({ id, type: "raw", text: t.raw.trim() });
        else out.push({ id, type: "list", ordered: l.ordered, items: l.items.map((i) => i.text.trim()) });
        break;
      }
      case "blockquote":
        out.push({ id, type: "quote", text: t.raw.trim().split("\n").map((l) => l.replace(/^>\s?/, "")).join("\n") });
        break;
      case "code": {
        const c = t as Tokens.Code;
        out.push({ id, type: "code", lang: c.lang ?? "", text: c.text });
        break;
      }
      case "hr":
        out.push({ id, type: "separator" });
        break;
      default:
        if (t.raw.trim()) out.push({ id, type: "raw", text: t.raw.trim() });
    }
  }
}

/** Markdown (with shortcodes) → blocks. */
export function parseBlocks(md: string): Block[] {
  const out: Block[] = [];
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  let buf: string[] = [];
  const flush = () => {
    if (buf.join("").trim()) fromTokens(Lexer.lex(buf.join("\n"), { gfm: true }), out);
    buf = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const open = line.match(/^\[(gallery|columns)([^\]]*)\]$/i);
    if (open) {
      const name = open[1].toLowerCase();
      const end = lines.findIndex((l, j) => j > i && l.trim().toLowerCase() === `[/${name}]`);
      if (end > i) {
        flush();
        const inner = lines.slice(i + 1, end).join("\n");
        if (name === "gallery") {
          out.push({ id: newId(), type: "gallery", columns: Number(attr(open[2], "columns")) || 3, images: parseImages(inner) });
        } else {
          out.push({ id: newId(), type: "columns", cols: inner.split(/^\[column\]\s*$/im).map((c) => c.trim()).filter((c, k) => c || k > 0) });
        }
        i = end;
        continue;
      }
    }
    const btn = line.match(/^\[button([^\]]*)\]$/i);
    if (btn) {
      flush();
      const a = btn[1];
      out.push({
        id: newId(),
        type: "button",
        url: attr(a, "url"),
        label: attr(a, "label") || "Learn more",
        style: attr(a, "style") === "outline" ? "outline" : "primary",
        align: (["center", "right"].includes(attr(a, "align")) ? attr(a, "align") : "left") as "left",
        sponsored: /sponsored/.test(attr(a, "rel")),
      });
      continue;
    }
    const prod = line.match(/^\[product\s+id=["']?(\d+)["']?\s*\]$/i);
    if (prod) {
      flush();
      out.push({ id: newId(), type: "product", productId: Number(prod[1]) });
      continue;
    }
    const embed = line.match(/^\[embed([^\]]*)\]$/i);
    if (embed) {
      flush();
      out.push({ id: newId(), type: "embed", url: attr(embed[1], "url") });
      continue;
    }
    buf.push(lines[i]);
  }
  flush();
  return out.length ? out : [emptyBlock("paragraph")];
}

const q = (s: string) => `"${s.replace(/"/g, "'")}"`;

function imageMd(src: string, alt: string, caption = "") {
  return `![${alt.replace(/[[\]]/g, "")}](${src.replace(/\s/g, "%20")}${caption ? ` ${q(caption)}` : ""})`;
}

export function blockToMarkdown(b: Block): string {
  switch (b.type) {
    case "paragraph": return b.text.trim();
    case "heading": return b.text.trim() ? `${"#".repeat(b.level)} ${b.text.trim().replace(/\n+/g, " ")}` : "";
    case "list":
      return b.items.filter((i) => i.trim()).map((i, n) => `${b.ordered ? `${n + 1}.` : "-"} ${i.trim().replace(/\n+/g, " ")}`).join("\n");
    case "quote": return b.text.trim() ? b.text.trim().split("\n").map((l) => `> ${l}`).join("\n") : "";
    case "image": {
      if (!b.src) return "";
      const img = imageMd(b.src, b.alt, b.caption);
      return b.link ? `[${img}](${b.link})` : img;
    }
    case "gallery":
      return b.images.length ? `[gallery columns=${b.columns}]\n${b.images.map((i) => imageMd(i.src, i.alt)).join("\n")}\n[/gallery]` : "";
    case "columns":
      return `[columns]\n${b.cols.map((c) => `[column]\n${c.trim()}`).join("\n")}\n[/columns]`;
    case "button":
      return b.url ? `[button url=${q(b.url)} label=${q(b.label || "Learn more")} style=${b.style} align=${b.align}${b.sponsored ? ` rel="sponsored nofollow noopener"` : ""}]` : "";
    case "product": return b.productId ? `[product id=${b.productId}]` : "";
    case "embed": return b.url ? `[embed url=${q(b.url)}]` : "";
    case "code": return b.text ? "```" + b.lang + "\n" + b.text.replace(/\n$/, "") + "\n```" : "";
    case "separator": return "---";
    case "raw": return b.text.trim();
  }
}

/** Blocks → Markdown. */
export function serializeBlocks(blocks: Block[]) {
  return blocks.map(blockToMarkdown).filter(Boolean).join("\n\n") + "\n";
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  paragraph: "Paragraph",
  heading: "Heading",
  list: "List",
  quote: "Quote",
  image: "Image",
  gallery: "Gallery",
  columns: "Columns",
  button: "Button",
  product: "Affiliate Product",
  embed: "Video Embed",
  code: "Code",
  separator: "Separator",
  raw: "Custom Markdown",
};

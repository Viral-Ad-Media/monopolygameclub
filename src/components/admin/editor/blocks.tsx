"use client";

import { useLayoutEffect, useRef } from "react";
import { BLOCK_LABELS, type Block, type BlockType } from "@/lib/blocks";
import * as I from "../icons";
import type { PickedMedia } from "../media-picker";
import type { ProductOption } from "../product-picker";
import { ProductPreview } from "../product-preview";

export function AutoTextarea({
  value,
  onChange,
  className,
  placeholder,
  minRows = 1,
  onKeyDown,
  ...rest
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
  minRows?: number;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  "aria-label"?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={minRows}
      className={className}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      {...rest}
    />
  );
}

/** Wraps the selected text in a textarea with markdown markers. */
function wrapSelection(e: React.MouseEvent, before: string, after: string, current: string, onChange: (v: string) => void) {
  e.preventDefault();
  const t = (e.currentTarget.closest("[data-block]") as HTMLElement | null)?.querySelector("textarea");
  if (!t) return;
  const { selectionStart: s, selectionEnd: en } = t;
  const sel = current.slice(s, en) || "text";
  let a = before;
  if (before === "[") {
    const url = prompt("Link URL (https://… or /page)");
    if (!url) return;
    a = "[";
    after = `](${url})`;
  }
  onChange(current.slice(0, s) + a + sel + after + current.slice(en));
  setTimeout(() => {
    t.focus();
    t.setSelectionRange(s + a.length, s + a.length + sel.length);
  }, 0);
}

type Props = {
  block: Block;
  selected: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<Block>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onEnter: () => void;
  onBackspaceEmpty: () => void;
  onTransform: (t: BlockType) => void;
  openMedia: (mode: "single" | "multiple", cb: (m: PickedMedia[]) => void) => void;
  openProducts: (cb: (id: number) => void) => void;
  products: ProductOption[];
};

export function BlockView(p: Props) {
  const { block: b, onChange } = p;
  const set = (patch: Record<string, unknown>) => onChange(patch as Partial<Block>);
  const textKeys = (e: React.KeyboardEvent<HTMLTextAreaElement>, text: string) => {
    if (e.key === "Enter" && !e.shiftKey && (b.type === "paragraph" || b.type === "heading")) {
      const t = e.currentTarget;
      if (t.selectionStart === text.length) {
        e.preventDefault();
        p.onEnter();
      }
    }
    if (e.key === "Backspace" && text === "" && b.type === "paragraph") {
      e.preventDefault();
      p.onBackspaceEmpty();
    }
  };
  const hasText = "text" in b && (b.type === "paragraph" || b.type === "heading" || b.type === "quote");

  return (
    <div className={`wpe-block ${p.selected ? "selected" : ""}`} data-block={b.id} onFocus={p.onSelect} onClick={p.onSelect}>
      {p.selected && (
        <div className="wpe-block-toolbar" onMouseDown={(e) => e.target instanceof HTMLSelectElement || e.preventDefault()}>
          {hasText ? (
            <select value={b.type === "heading" ? `h${b.level}` : b.type} onChange={(e) => {
              const v = e.target.value;
              if (v.startsWith("h")) { if (b.type !== "heading") p.onTransform("heading"); setTimeout(() => set({ level: Number(v.slice(1)) }), 0); }
              else p.onTransform(v as BlockType);
            }} aria-label="Transform block">
              <option value="paragraph">Paragraph</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
              <option value="h4">Heading 4</option>
              <option value="quote">Quote</option>
              <option value="list">List</option>
            </select>
          ) : (
            <span style={{ padding: "0 10px", fontWeight: 600, display: "flex", alignItems: "center" }}>{BLOCK_LABELS[b.type]}</span>
          )}
          <span style={{ display: "flex" }}>
            <button title="Move up" onClick={() => p.onMove(-1)}><I.IconUp size={16} /></button>
            <button title="Move down" onClick={() => p.onMove(1)}><I.IconDown size={16} /></button>
          </span>
          {(b.type === "paragraph" || b.type === "quote" || b.type === "list") && (
            <span style={{ display: "flex" }}>
              <button title="Bold" style={{ fontWeight: 700 }} onMouseDown={(e) => b.type !== "list" && wrapSelection(e, "**", "**", b.text, (v) => set({ text: v }))}>B</button>
              <button title="Italic" style={{ fontStyle: "italic", fontFamily: "Georgia" }} onMouseDown={(e) => b.type !== "list" && wrapSelection(e, "*", "*", b.text, (v) => set({ text: v }))}>I</button>
              <button title="Link" onMouseDown={(e) => b.type !== "list" && wrapSelection(e, "[", "]", b.text, (v) => set({ text: v }))}>🔗</button>
            </span>
          )}
          <span style={{ display: "flex" }}>
            <button title="Duplicate" onClick={p.onDuplicate}>⧉</button>
            <button title="Remove block" onClick={p.onRemove}><I.IconTrash size={16} /></button>
          </span>
        </div>
      )}
      <BlockBody {...p} set={set} textKeys={textKeys} />
    </div>
  );
}

function BlockBody({ block: b, set, textKeys, openMedia, openProducts, products }: Props & { set: (p: Record<string, unknown>) => void; textKeys: (e: React.KeyboardEvent<HTMLTextAreaElement>, t: string) => void }) {
  switch (b.type) {
    case "paragraph":
      return <AutoTextarea className="wpe-text" value={b.text} placeholder="Type text, or click + to add a block" onChange={(v) => set({ text: v })} onKeyDown={(e) => textKeys(e, b.text)} aria-label="Paragraph" />;
    case "heading":
      return <AutoTextarea className={`wpe-text h${b.level}`} value={b.text} placeholder="Heading" onChange={(v) => set({ text: v.replace(/\n/g, " ") })} onKeyDown={(e) => textKeys(e, b.text)} aria-label={`Heading ${b.level}`} />;
    case "quote":
      return <AutoTextarea className="wpe-text quote" value={b.text} placeholder="Add quote" onChange={(v) => set({ text: v })} aria-label="Quote" />;
    case "list":
      return (
        <div style={{ display: "flex", gap: 8 }}>
          <span style={{ fontFamily: "Georgia", fontSize: 18, lineHeight: 1.7, color: "#757575", whiteSpace: "pre" }}>{b.items.map((_, i) => (b.ordered ? `${i + 1}.` : "•")).join("\n")}</span>
          <AutoTextarea className="wpe-text" value={b.items.join("\n")} placeholder="List item (one per line)" onChange={(v) => set({ items: v.split("\n") })} aria-label="List items, one per line" />
        </div>
      );
    case "code":
      return <AutoTextarea className="wpe-text code" value={b.text} placeholder="Write code…" onChange={(v) => set({ text: v })} aria-label="Code" />;
    case "raw":
      return <AutoTextarea className="wpe-text raw" value={b.text} placeholder="Markdown or table" onChange={(v) => set({ text: v })} aria-label="Custom Markdown" />;
    case "separator":
      return <hr style={{ border: 0, borderTop: "2px solid #ccc", width: 100, margin: "24px auto" }} />;
    case "image":
      return b.src ? (
        <figure style={{ margin: "8px 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.src} alt={b.alt} style={{ maxWidth: "100%", display: "block", margin: "0 auto" }} />
          <input type="text" value={b.caption} placeholder="Add caption" onChange={(e) => set({ caption: e.target.value })} style={{ width: "100%", textAlign: "center", border: 0, color: "#757575", marginTop: 6 }} aria-label="Caption" />
          {!b.alt && <p style={{ color: "#c62828", fontSize: 12, margin: "4px 0 0", textAlign: "center" }}>Add alt text in the Block settings.</p>}
        </figure>
      ) : (
        <div className="wpe-placeholder">
          <I.IconImage /> <p style={{ margin: "6px 0 10px" }}>Image</p>
          <button className="wpa-btn wpa-btn-primary" onClick={() => openMedia("single", ([m]) => m && set({ src: m.url, alt: m.alt }))}>Media Library</button>
        </div>
      );
    case "gallery":
      return b.images.length ? (
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: `repeat(${b.columns}, minmax(0, 1fr))` }}>
          {b.images.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={img.src} alt={img.alt} style={{ width: "100%", aspectRatio: "1", objectFit: "cover" }} />
          ))}
        </div>
      ) : (
        <div className="wpe-placeholder">
          <I.IconGallery /> <p style={{ margin: "6px 0 10px" }}>Gallery</p>
          <button className="wpa-btn wpa-btn-primary" onClick={() => openMedia("multiple", (ms) => set({ images: ms.map((m) => ({ src: m.url, alt: m.alt })) }))}>Choose images</button>
        </div>
      );
    case "columns":
      return (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: `repeat(${b.cols.length}, minmax(0, 1fr))` }}>
          {b.cols.map((c, i) => (
            <div key={i} style={{ border: "1px dashed #c3c4c7", padding: 8, minWidth: 0 }}>
              <AutoTextarea className="wpe-text" value={c} placeholder={`Column ${i + 1} (Markdown)`} onChange={(v) => set({ cols: b.cols.map((x, j) => (j === i ? v : x)) })} aria-label={`Column ${i + 1}`} />
            </div>
          ))}
        </div>
      );
    case "button":
      return (
        <p style={{ display: "flex", justifyContent: b.align === "center" ? "center" : b.align === "right" ? "flex-end" : "flex-start", margin: "12px 0" }}>
          <span
            style={{
              display: "inline-block",
              padding: "10px 22px",
              borderRadius: 8,
              fontWeight: 700,
              ...(b.style === "primary" ? { background: "#d4001a", color: "#fff" } : { border: "2px solid #1c1917", color: "#1c1917" }),
            }}
          >
            <input value={b.label} onChange={(e) => set({ label: e.target.value })} style={{ background: "transparent", border: 0, color: "inherit", font: "inherit", width: `${Math.max(6, b.label.length + 1)}ch`, textAlign: "center", padding: 0, minHeight: 0 }} aria-label="Button text" />
          </span>
          {!b.url && <span style={{ alignSelf: "center", marginLeft: 10, color: "#c62828", fontSize: 12 }}>Set the link in Block settings</span>}
        </p>
      );
    case "product": {
      const prod = products.find((x) => x.id === b.productId);
      return prod ? (
        <ProductPreview product={prod} />
      ) : (
        <div className="wpe-placeholder">
          <I.IconProduct /> <p style={{ margin: "6px 0 10px" }}>Affiliate Product</p>
          <button className="wpa-btn wpa-btn-primary" onClick={() => openProducts((id) => set({ productId: id }))}>Choose or create a product</button>
        </div>
      );
    }
    case "embed": {
      const yt = b.url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i)?.[1];
      const vm = b.url.match(/vimeo\.com\/(?:video\/)?(\d+)/i)?.[1];
      const src = yt ? `https://www.youtube-nocookie.com/embed/${yt}` : vm ? `https://player.vimeo.com/video/${vm}` : "";
      return src ? (
        <div style={{ position: "relative", aspectRatio: "16/9", background: "#000" }}>
          <iframe src={src} title="Video" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} allowFullScreen />
        </div>
      ) : (
        <div className="wpe-placeholder">
          <I.IconVideo /> <p style={{ margin: "6px 0 10px" }}>Paste a YouTube or Vimeo link</p>
          <input type="url" value={b.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" style={{ width: "100%" }} aria-label="Video URL" />
        </div>
      );
    }
  }
}

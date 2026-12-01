"use client";

import { useEffect, useRef, useState } from "react";
import type { MediaItem } from "@/app/admin/media-actions";
import { IconClose, IconRotate } from "./icons";

type Crop = { x: number; y: number; w: number; h: number }; // fractions 0..1 of the rotated image

const RATIOS: Record<string, number | null> = { Free: null, "1:1": 1, "4:3": 4 / 3, "16:9": 16 / 9, "3:2": 3 / 2 };

/** Crop, rotate, flip and resize an image in the browser, then save as a new file or replace the original. */
export function ImageEditor({ item, onClose, onSave }: { item: MediaItem; onClose: () => void; onSave: (file: File, replace: boolean) => Promise<void> }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<Crop>({ x: 0, y: 0, w: 1, h: 1 });
  const [ratio, setRatio] = useState("Free");
  const [maxWidth, setMaxWidth] = useState(0);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | "new"; sx: number; sy: number; start: Crop } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => {
      setImg(i);
      setMaxWidth(i.naturalWidth);
    };
    i.onerror = () => setErr("Couldn't load this image for editing.");
    i.src = item.url;
  }, [item.url]);

  const rotated = rotation % 180 !== 0;
  const W = img ? (rotated ? img.naturalHeight : img.naturalWidth) : 1;
  const H = img ? (rotated ? img.naturalWidth : img.naturalHeight) : 1;

  /** Draws the rotated/flipped full image to a canvas. */
  function renderFull() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d")!;
    ctx.translate(W / 2, H / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img!, -img!.naturalWidth / 2, -img!.naturalHeight / 2);
    return c;
  }

  const [preview, setPreview] = useState<string>("");
  useEffect(() => {
    if (!img) return;
    // Drawing to a canvas is external work; the preview follows from it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(renderFull().toDataURL("image/jpeg", 0.8));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, rotation, flipH, flipV]);

  const applyRatio = (name: string) => {
    setRatio(name);
    const r = RATIOS[name];
    if (!r) return;
    // Largest centred crop with this pixel ratio.
    let w = 1, h = (W / r) / H;
    if (h > 1) { h = 1; w = (H * r) / W; }
    setCrop({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  };

  const pos = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const onDown = (e: React.PointerEvent) => {
    const p = pos(e);
    const inside = p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h;
    drag.current = { mode: inside ? "move" : "new", sx: p.x, sy: p.y, start: crop };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = pos(e);
    if (d.mode === "move") {
      setCrop({ ...d.start, x: Math.min(1 - d.start.w, Math.max(0, d.start.x + p.x - d.sx)), y: Math.min(1 - d.start.h, Math.max(0, d.start.y + p.y - d.sy)) });
    } else {
      const w = Math.abs(p.x - d.sx);
      let h = Math.abs(p.y - d.sy);
      const r = RATIOS[ratio];
      if (r) h = Math.min(1, (w * W) / r / H);
      const x = p.x < d.sx ? d.sx - w : d.sx;
      const y = p.y < d.sy ? d.sy - h : d.sy;
      if (w > 0.02 && h > 0.02) setCrop({ x: Math.max(0, x), y: Math.max(0, y), w: Math.min(w, 1 - Math.max(0, x)), h: Math.min(h, 1 - Math.max(0, y)) });
    }
  };

  async function save(replace: boolean) {
    if (!img) return;
    setSaving(true);
    setErr(null);
    try {
      const full = renderFull();
      const cw = Math.round(crop.w * W), ch = Math.round(crop.h * H);
      const scale = maxWidth && maxWidth < cw ? maxWidth / cw : 1;
      const out = document.createElement("canvas");
      out.width = Math.round(cw * scale);
      out.height = Math.round(ch * scale);
      out.getContext("2d")!.drawImage(full, Math.round(crop.x * W), Math.round(crop.y * H), cw, ch, 0, 0, out.width, out.height);
      const type = item.mimeType === "image/png" ? "image/png" : item.mimeType === "image/webp" ? "image/webp" : "image/jpeg";
      const blob: Blob = await new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error("Export failed"))), type, 0.9));
      const base = item.filename.replace(/\.[a-z0-9]+$/i, "");
      const ext = type.split("/")[1].replace("jpeg", "jpg");
      await onSave(new File([blob], `${base}${replace ? "" : "-edited"}.${ext}`, { type }), replace);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save the image.");
      setSaving(false);
    }
  }

  return (
    <div className="wpa-modal-backdrop">
      <div className="wpa-modal" role="dialog" aria-label="Edit image" style={{ maxWidth: 980 }}>
        <div className="wpa-modal-head">
          <h2>Edit image</h2>
          <button className="wpe-icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>
        </div>
        <div className="wpa-modal-body" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 220px", gap: 16 }}>
          <div style={{ display: "grid", placeItems: "center", background: "#1e1e1e", padding: 12, minHeight: 300 }}>
            {err && <p style={{ color: "#fff" }}>{err}</p>}
            {preview && (
              <div ref={stage} style={{ position: "relative", touchAction: "none", cursor: "crosshair", maxWidth: "100%" }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="" draggable={false} style={{ display: "block", maxWidth: "100%", maxHeight: "60vh", userSelect: "none" }} />
                <div style={{ position: "absolute", left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%`, outline: "2px dashed #fff", boxShadow: "0 0 0 9999px rgba(0,0,0,.55)", cursor: "move" }} />
              </div>
            )}
          </div>
          <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
            <strong>Rotate & flip</strong>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button className="wpa-btn" onClick={() => { setRotation((r) => (r + 270) % 360); setCrop({ x: 0, y: 0, w: 1, h: 1 }); }} title="Rotate left"><span style={{ transform: "scaleX(-1)", display: "inline-flex" }}><IconRotate size={16} /></span></button>
              <button className="wpa-btn" onClick={() => { setRotation((r) => (r + 90) % 360); setCrop({ x: 0, y: 0, w: 1, h: 1 }); }} title="Rotate right"><IconRotate size={16} /></button>
              <button className="wpa-btn" onClick={() => setFlipH((f) => !f)}>Flip ↔</button>
              <button className="wpa-btn" onClick={() => setFlipV((f) => !f)}>Flip ↕</button>
            </div>
            <strong>Crop</strong>
            <select value={ratio} onChange={(e) => applyRatio(e.target.value)} aria-label="Aspect ratio">
              {Object.keys(RATIOS).map((r) => <option key={r}>{r}</option>)}
            </select>
            <span style={{ fontSize: 12, color: "#646970" }}>Drag on the image to draw a crop box, or drag the box to move it.</span>
            <button className="wpa-btn" onClick={() => setCrop({ x: 0, y: 0, w: 1, h: 1 })}>Reset crop</button>
            <strong>Scale</strong>
            <label style={{ display: "grid", gap: 2 }}>
              Max width (px)
              <input type="number" min={50} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} />
            </label>
            <span style={{ fontSize: 12, color: "#646970" }}>Output: {Math.round(Math.min(maxWidth || Infinity, crop.w * W))} × {Math.round(crop.h * H * Math.min(1, (maxWidth || Infinity) / (crop.w * W)))} px</span>
          </div>
        </div>
        <div className="wpa-modal-foot">
          <button className="wpa-btn" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="wpa-btn" onClick={() => save(false)} disabled={saving || !img}>Save as copy</button>
          <button className="wpa-btn wpa-btn-primary" onClick={() => save(true)} disabled={saving || !img}>{saving ? "Saving…" : "Save (replace original)"}</button>
        </div>
      </div>
    </div>
  );
}

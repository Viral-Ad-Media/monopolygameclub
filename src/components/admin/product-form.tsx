"use client";

import { useActionState, useState } from "react";
import { saveProduct, type ProductState } from "@/app/admin/product-actions";
import { PRODUCT_LAYOUTS, type AffiliateProduct } from "@/db/schema";
import { MediaPicker } from "./media-picker";
import type { ProductOption } from "./product-picker";
import { ProductPreview } from "./product-preview";

const EMPTY: ProductOption = { id: 0, name: "", imageUrl: "", imageAlt: "", productUrl: "", price: "", badge: null, description: "", buttonLabel: "Check price", rating: null, layout: "horizontal", accentColor: "#d4001a" };
const LAYOUT_LABELS = { horizontal: "Horizontal box (image left)", card: "Product card (image on top)", compact: "Compact row" };
const SWATCHES = ["#d4001a", "#0f766e", "#2563a8", "#7c3aed", "#ea580c", "#1c1917", "#16a34a"];

export function ProductForm({ product }: { product?: AffiliateProduct }) {
  const [p, setP] = useState<ProductOption>(product ?? EMPTY);
  const [state, action, pending] = useActionState<ProductState, FormData>(saveProduct, undefined);
  const [picking, setPicking] = useState(false);
  const set = (patch: Partial<ProductOption>) => setP((x) => ({ ...x, ...patch }));
  return (
    <form action={action} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 24 }} className="wpa-product-form">
      {p.id > 0 && <input type="hidden" name="id" value={p.id} />}
      <div>
        <div className="wpa-postbox">
          <h2>Product details</h2>
          <div className="wpa-postbox-body" style={{ display: "grid", gap: 12 }}>
            <label style={{ display: "grid", gap: 4 }}>Product name<input type="text" name="name" required value={p.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <label style={{ display: "grid", gap: 4 }}>Product (affiliate) URL<input type="url" name="productUrl" required placeholder="https://www.amazon.com/dp/…?tag=yourtag-20" value={p.productUrl} onChange={(e) => set({ productUrl: e.target.value })} /></label>
            <span className="wpa-desc">The image, the name and the button all link here.</span>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={{ display: "grid", gap: 4 }}>Price<input type="text" name="price" placeholder="$29.99" value={p.price} onChange={(e) => set({ price: e.target.value })} /></label>
              <label style={{ display: "grid", gap: 4 }}>Rating (0-5)<input type="number" name="rating" step="0.1" min={0} max={5} value={p.rating ?? ""} onChange={(e) => set({ rating: e.target.value === "" ? null : Number(e.target.value) })} /></label>
            </div>
            <label style={{ display: "grid", gap: 4 }}>Short description<textarea name="description" rows={3} value={p.description} onChange={(e) => set({ description: e.target.value })} /></label>
          </div>
        </div>
        <div className="wpa-postbox">
          <h2>Product image</h2>
          <div className="wpa-postbox-body" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button type="button" className="wpa-btn" onClick={() => setPicking(true)}>{p.imageUrl ? "Replace image" : "Choose or upload image"}</button>
              {p.imageUrl && <button type="button" className="wpa-btn-link danger" onClick={() => set({ imageUrl: "" })}>Remove</button>}
            </div>
            <label style={{ display: "grid", gap: 4 }}>Image URL<input type="text" name="imageUrl" value={p.imageUrl} onChange={(e) => set({ imageUrl: e.target.value })} placeholder="/media/… or https://…" /></label>
            <label style={{ display: "grid", gap: 4 }}>Image alt text<input type="text" name="imageAlt" value={p.imageAlt} onChange={(e) => set({ imageAlt: e.target.value })} /></label>
          </div>
        </div>
        <div className="wpa-postbox">
          <h2>Design</h2>
          <div className="wpa-postbox-body" style={{ display: "grid", gap: 12 }}>
            <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 6 }}>
              <legend style={{ fontWeight: 600, marginBottom: 4 }}>Layout</legend>
              {PRODUCT_LAYOUTS.map((l) => (
                <label key={l} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input type="radio" name="layout" value={l} checked={p.layout === l} onChange={() => set({ layout: l })} /> {LAYOUT_LABELS[l]}
                </label>
              ))}
            </fieldset>
            <label style={{ display: "grid", gap: 4 }}>
              Accent colour (border, badge and button)
              <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <input type="color" name="accentColor" value={p.accentColor} onChange={(e) => set({ accentColor: e.target.value })} style={{ width: 44, height: 32, padding: 0 }} />
                {SWATCHES.map((c) => (
                  <button key={c} type="button" aria-label={c} onClick={() => set({ accentColor: c })} style={{ width: 22, height: 22, borderRadius: 999, background: c, border: p.accentColor === c ? "2px solid #000" : "1px solid #ccc", cursor: "pointer" }} />
                ))}
              </span>
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={{ display: "grid", gap: 4 }}>Button text<input type="text" name="buttonLabel" value={p.buttonLabel} onChange={(e) => set({ buttonLabel: e.target.value })} /></label>
              <label style={{ display: "grid", gap: 4 }}>Badge (optional)<input type="text" name="badge" placeholder="Best value" value={p.badge ?? ""} onChange={(e) => set({ badge: e.target.value || null })} /></label>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button className="wpa-btn wpa-btn-primary wpa-btn-lg" disabled={pending}>{pending ? "Saving…" : p.id ? "Update product" : "Save product"}</button>
          {state?.error && <span role="alert" style={{ color: "#c62828" }}>{state.error}</span>}
          {state?.ok && <span style={{ color: "#1e7e34" }}>{state.ok}</span>}
        </div>
      </div>
      <div>
        <div className="wpa-postbox" style={{ position: "sticky", top: 44 }}>
          <h2>Live preview</h2>
          <div className="wpa-postbox-body" style={{ background: "#fbf7ee" }}>
            <p style={{ fontFamily: "Georgia, serif", color: "#44403c" }}>Here&apos;s how it looks inside an article…</p>
            <ProductPreview product={{ ...p, name: p.name || "Product name" }} />
            {p.id > 0 && (
              <p style={{ marginBottom: 0 }}>
                Shortcode: <code>[product id={p.id}]</code> (or use the Affiliate Product block in the editor)
              </p>
            )}
          </div>
        </div>
      </div>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={([m]) => { if (m) set({ imageUrl: m.url, imageAlt: p.imageAlt || m.alt }); setPicking(false); }} />}
      <style>{`@media (max-width: 960px) { .wpa-product-form { grid-template-columns: 1fr !important; } }`}</style>
    </form>
  );
}

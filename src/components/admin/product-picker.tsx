"use client";

import Link from "next/link";
import { useState } from "react";
import type { AffiliateProduct } from "@/db/schema";
import { IconClose } from "./icons";
import { ProductPreview } from "./product-preview";

export type ProductOption = Pick<AffiliateProduct, "id" | "name" | "imageUrl" | "imageAlt" | "productUrl" | "price" | "badge" | "description" | "buttonLabel" | "rating" | "layout" | "accentColor">;

export function ProductPicker({ products, onPick, onClose }: { products: ProductOption[]; onPick: (id: number) => void; onClose: () => void; onCreated?: (p: ProductOption) => void }) {
  const [q, setQ] = useState("");
  const shown = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="wpa-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wpa-modal" role="dialog" aria-label="Insert affiliate product" style={{ maxWidth: 820 }}>
        <div className="wpa-modal-head">
          <h2>Insert Affiliate Product</h2>
          <button className="wpe-icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>
        </div>
        <div className="wpa-modal-body">
          <div className="wpa-tablenav">
            <input type="search" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
            <span className="spacer" />
            <Link className="wpa-btn" href="/admin/products/new" target="_blank">Create a new product ↗</Link>
          </div>
          {shown.length === 0 && <p className="wpa-empty">No products yet. Create one, then reopen this window (save your post first).</p>}
          <div style={{ display: "grid", gap: 12 }}>
            {shown.map((p) => (
              <button key={p.id} onClick={() => onPick(p.id)} style={{ textAlign: "left", background: "none", border: "1px solid #dcdcde", padding: "0 10px", cursor: "pointer" }}>
                <ProductPreview product={p} compact />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

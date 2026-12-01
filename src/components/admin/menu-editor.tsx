"use client";

import { useState } from "react";
import type { MenuItem } from "@/lib/options";
import { IconDown, IconTrash, IconUp } from "./icons";

export function MenuList({ name, initial, suggestions, onChange }: { name?: string; initial: MenuItem[]; suggestions: MenuItem[]; onChange?: (items: MenuItem[]) => void }) {
  const [items, setRaw] = useState(initial);
  const setItems = (fn: (x: MenuItem[]) => MenuItem[]) => {
    const next = fn(items);
    setRaw(next);
    onChange?.(next.filter((i) => i.label && i.href));
  };
  const move = (i: number, d: number) => setItems((it) => {
    const j = i + d;
    if (j < 0 || j >= it.length) return it;
    const c = [...it];
    [c[i], c[j]] = [c[j], c[i]];
    return c;
  });
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {name && <input type="hidden" name={name} value={JSON.stringify(items.filter((i) => i.label && i.href))} />}
      {items.length === 0 && <p style={{ color: "#646970" }}>No items. Add some below.</p>}
      {items.map((it, i) => (
        <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", background: "#fff", border: "1px solid #dcdcde", padding: 8 }}>
          <input type="text" value={it.label} placeholder="Navigation label" aria-label="Label" onChange={(e) => setItems((x) => x.map((y, k) => (k === i ? { ...y, label: e.target.value } : y)))} style={{ flex: 1 }} />
          <input type="text" value={it.href} placeholder="/path or https://" aria-label="URL" onChange={(e) => setItems((x) => x.map((y, k) => (k === i ? { ...y, href: e.target.value } : y)))} style={{ flex: 1.3 }} />
          <button type="button" className="wpa-btn wpa-btn-sm" onClick={() => move(i, -1)} aria-label="Move up"><IconUp size={14} /></button>
          <button type="button" className="wpa-btn wpa-btn-sm" onClick={() => move(i, 1)} aria-label="Move down"><IconDown size={14} /></button>
          <button type="button" className="wpa-btn wpa-btn-sm wpa-btn-danger" onClick={() => setItems((x) => x.filter((_, k) => k !== i))} aria-label="Remove"><IconTrash size={14} /></button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="wpa-btn" onClick={() => setItems((x) => [...x, { label: "", href: "" }])}>+ Custom link</button>
        {suggestions.length > 0 && <select aria-label="Add a page" value="" onChange={(e) => {
          const s = suggestions.find((x) => x.href === e.target.value);
          if (s) setItems((x) => [...x, s]);
        }}>
          <option value="">+ Add page, post or game…</option>
          {suggestions.map((s) => <option key={s.href} value={s.href}>{s.label}</option>)}
        </select>}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import type { Widget } from "@/lib/options";
import { MenuList } from "./menu-editor";
import { IconDown, IconTrash, IconUp } from "./icons";

const LABELS = { text: "Text", links: "Links", games: "Game list", recent: "Recent posts" };

export function WidgetEditor({ initial }: { initial: Widget[] }) {
  const [ws, setWs] = useState<Widget[]>(initial);
  const set = (i: number, patch: Partial<Widget>) => setWs((x) => x.map((w, k) => (k === i ? ({ ...w, ...patch } as Widget) : w)));
  const move = (i: number, d: number) => setWs((x) => {
    const j = i + d;
    if (j < 0 || j >= x.length) return x;
    const c = [...x];
    [c[i], c[j]] = [c[j], c[i]];
    return c;
  });
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <input type="hidden" name="footer" value={JSON.stringify(ws)} />
      {ws.map((w, i) => (
        <div key={i} className="wpa-postbox" style={{ margin: 0 }}>
          <div className="wpa-postbox-title">
            <span>{LABELS[w.type]}{w.title ? `: ${w.title}` : ""}</span>
            <span style={{ display: "flex", gap: 4 }}>
              <button type="button" className="wpa-btn wpa-btn-sm" onClick={() => move(i, -1)} aria-label="Move up"><IconUp size={14} /></button>
              <button type="button" className="wpa-btn wpa-btn-sm" onClick={() => move(i, 1)} aria-label="Move down"><IconDown size={14} /></button>
              <button type="button" className="wpa-btn wpa-btn-sm wpa-btn-danger" onClick={() => setWs((x) => x.filter((_, k) => k !== i))} aria-label="Remove"><IconTrash size={14} /></button>
            </span>
          </div>
          <div className="wpa-postbox-body" style={{ display: "grid", gap: 8 }}>
            <label style={{ display: "grid", gap: 4 }}>Title<input type="text" value={w.title} onChange={(e) => set(i, { title: e.target.value })} /></label>
            {w.type === "text" && <label style={{ display: "grid", gap: 4 }}>Text<textarea rows={4} value={w.text} onChange={(e) => set(i, { text: e.target.value })} /></label>}
            {w.type === "recent" && <label style={{ display: "grid", gap: 4 }}>Number of posts<input type="number" min={1} max={10} value={w.count} onChange={(e) => set(i, { count: Number(e.target.value) })} style={{ width: 80 }} /></label>}
            {w.type === "links" && <LinksField value={w.links} onChange={(links) => set(i, { links })} />}
            {w.type === "games" && <p style={{ margin: 0, color: "#646970" }}>Lists every game section.</p>}
          </div>
        </div>
      ))}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" className="wpa-btn" onClick={() => setWs((x) => [...x, { type: "text", title: "About", text: "" }])}>+ Text</button>
        <button type="button" className="wpa-btn" onClick={() => setWs((x) => [...x, { type: "links", title: "Links", links: [] }])}>+ Links</button>
        <button type="button" className="wpa-btn" onClick={() => setWs((x) => [...x, { type: "games", title: "Games" }])}>+ Game list</button>
        <button type="button" className="wpa-btn" onClick={() => setWs((x) => [...x, { type: "recent", title: "Latest articles", count: 5 }])}>+ Recent posts</button>
      </div>
    </div>
  );
}

function LinksField({ value, onChange }: { value: { label: string; href: string }[]; onChange: (v: { label: string; href: string }[]) => void }) {
  return <MenuList initial={value} suggestions={[]} onChange={onChange} />;
}

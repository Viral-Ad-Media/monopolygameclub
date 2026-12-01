"use client";

import { useActionState, useState } from "react";
import type { Category } from "@/db/schema";
import { saveCategory, type FormState } from "@/app/admin/actions";
import { MediaPicker } from "./admin/media-picker";

export function CategoryForm({ category, compact = false }: { category?: Category; compact?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCategory, undefined);
  const [cover, setCover] = useState(category?.coverImage ?? "");
  const [picking, setPicking] = useState(false);
  const row = (label: string, field: React.ReactNode, hint?: string) => (
    <label style={{ display: "grid", gap: 4, marginBottom: 14 }}>
      <span style={{ fontWeight: 600 }}>{label}</span>
      {field}
      {hint && <span className="wpa-desc">{hint}</span>}
    </label>
  );
  return (
    <form action={action} key={state?.id ?? "f"} style={{ maxWidth: compact ? undefined : 820 }}>
      {category && <input type="hidden" name="id" value={category.id} />}
      {row("Name", <input type="text" name="name" required defaultValue={category?.name} />)}
      {!category && row("Slug", <input type="text" name="slug" />, "The URL, like /chess. Leave empty to use the name.")}
      {row("Tagline", <input type="text" name="tagline" defaultValue={category?.tagline} />)}
      {row("Description (meta description)", <textarea name="description" rows={3} defaultValue={category?.description} />)}
      <div style={{ display: "flex", gap: 16 }}>
        {row("Colour", <input type="color" name="color" defaultValue={category?.color ?? "#d4001a"} style={{ width: 60, height: 32 }} />)}
        {row("Order", <input type="number" name="sortOrder" defaultValue={category?.sortOrder ?? 0} style={{ width: 90 }} />)}
      </div>
      {row(
        "Cover image",
        <span style={{ display: "flex", gap: 6 }}>
          <input type="text" name="coverImage" value={cover} onChange={(e) => setCover(e.target.value)} style={{ flex: 1 }} />
          <button type="button" className="wpa-btn" onClick={() => setPicking(true)}>Choose</button>
        </span>,
      )}
      {!compact && row("Guide (Markdown)", <textarea name="body" rows={22} defaultValue={category?.body} style={{ fontFamily: "ui-monospace, monospace", fontSize: 13 }} />)}
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button className="wpa-btn wpa-btn-primary" disabled={pending}>{pending ? "Saving…" : category ? "Update" : "Add New Category"}</button>
        {state?.error && <span role="alert" style={{ color: "#c62828" }}>{state.error}</span>}
        {state?.ok && <span style={{ color: "#1e7e34" }}>{state.ok}</span>}
      </div>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={([m]) => { if (m) setCover(m.url); setPicking(false); }} />}
    </form>
  );
}

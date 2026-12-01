"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { deleteMedia, listMedia, mediaConfig, replaceMediaWith, updateMedia, type MediaItem } from "@/app/admin/media-actions";
import { ImageEditor } from "./image-editor";
import { uploadFile } from "./upload";

const fmtSize = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

/** Grid of uploaded and bundled media with upload, details, alt text, crop/rotate and delete. */
export function MediaLibrary({
  selectable = false,
  multiple = false,
  onSelectionChange,
  autoOpenUpload = false,
}: {
  selectable?: boolean;
  multiple?: boolean;
  onSelectionChange?: (items: MediaItem[]) => void;
  autoOpenUpload?: boolean;
}) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [blob, setBlob] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [focus, setFocus] = useState<MediaItem | null>(null);
  const [filter, setFilter] = useState("");
  const [kind, setKind] = useState<"all" | "uploaded" | "bundled">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listMedia().then(setItems);
    mediaConfig().then((c) => setBlob(c.blob));
  }, []);
  useEffect(() => {
    if (autoOpenUpload) setTimeout(() => fileRef.current?.click(), 100);
  }, [autoOpenUpload]);

  const shown = useMemo(
    () => (items ?? []).filter((m) => (kind === "all" || (kind === "bundled") === m.bundled) && (!filter || `${m.filename} ${m.alt}`.toLowerCase().includes(filter.toLowerCase()))),
    [items, filter, kind],
  );

  const toggle = (m: MediaItem) => {
    setFocus(m);
    if (!selectable) return;
    setSelected((s) => {
      const next = multiple ? (s.includes(m.url) ? s.filter((u) => u !== m.url) : [...s, m.url]) : [m.url];
      onSelectionChange?.((items ?? []).filter((i) => next.includes(i.url)).sort((a, b) => next.indexOf(a.url) - next.indexOf(b.url)));
      return next;
    });
  };

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const added: MediaItem[] = [];
    for (const f of Array.from(files)) {
      setBusy(`Uploading ${f.name}…`);
      try {
        added.push(await uploadFile(f, blob));
      } catch (e) {
        setError(e instanceof Error ? e.message : `Couldn't upload ${f.name}`);
      }
    }
    setBusy(null);
    if (added.length) {
      setItems((it) => [...added, ...(it ?? [])]);
      toggle(added[0]);
    }
  }

  async function saveFocus(patch: Partial<MediaItem>) {
    if (!focus?.id) return;
    const next = { ...focus, ...patch };
    setFocus(next);
    setItems((it) => it?.map((m) => (m.id === focus.id ? next : m)) ?? null);
    await updateMedia(focus.id, { alt: next.alt, caption: next.caption });
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 16 }}>
      <div style={{ minWidth: 0 }}>
        <div
          className="wpa-tablenav"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onFiles(e.dataTransfer.files);
          }}
        >
          <button className="wpa-btn wpa-btn-primary" onClick={() => fileRef.current?.click()} type="button">Upload files</button>
          <input ref={fileRef} type="file" multiple hidden accept="image/*,video/mp4,video/webm,application/pdf" onChange={(e) => onFiles(e.target.files)} />
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Filter media">
            <option value="all">All media items</option>
            <option value="uploaded">Uploaded</option>
            <option value="bundled">Theme images</option>
          </select>
          <input type="search" placeholder="Search media" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Search media" />
          <span style={{ color: "#646970" }}>{busy ?? `Max upload: ${blob ? "100 MB" : "4 MB"}. Drag files here to upload.`}</span>
        </div>
        {error && <div className="wpa-notice error"><p>{error}</p></div>}
        {!items ? (
          <p>Loading…</p>
        ) : shown.length === 0 ? (
          <p className="wpa-empty">No media found.</p>
        ) : (
          <div className="wpa-media-grid">
            {shown.map((m) => (
              <button key={m.url} type="button" className={`wpa-media-item ${selected.includes(m.url) || (!selectable && focus?.url === m.url) ? "selected" : ""}`} onClick={() => toggle(m)} title={m.filename}>
                {m.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt={m.alt} loading="lazy" />
                ) : (
                  <span style={{ display: "grid", placeItems: "center", height: "100%", fontSize: 12, padding: 8 }}>{m.filename}</span>
                )}
                {m.bundled && <span className="badge">theme</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {focus && (
        <aside style={{ width: 260, background: "#f6f7f7", borderLeft: "1px solid #dcdcde", padding: 12, alignSelf: "start", display: "grid", gap: 8 }} className="wpa-hide-mobile">
          <strong>Attachment details</strong>
          {focus.mimeType.startsWith("image/") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={focus.url} alt="" style={{ width: "100%", maxHeight: 160, objectFit: "contain", background: "#fff" }} />
          )}
          <div style={{ fontSize: 12, color: "#50575e", wordBreak: "break-all" }}>
            <div><strong>{focus.filename}</strong></div>
            {focus.createdAt && <div>{new Date(focus.createdAt).toLocaleDateString()}</div>}
            {focus.size > 0 && <div>{fmtSize(focus.size)}</div>}
            {focus.width && <div>{focus.width} × {focus.height} px</div>}
          </div>
          {focus.id ? (
            <>
              <label style={{ display: "grid", gap: 2 }}>Alt text<input type="text" defaultValue={focus.alt} key={`a${focus.id}`} onBlur={(e) => saveFocus({ alt: e.target.value })} /></label>
              <label style={{ display: "grid", gap: 2 }}>Caption<textarea rows={2} defaultValue={focus.caption} key={`c${focus.id}`} onBlur={(e) => saveFocus({ caption: e.target.value })} /></label>
            </>
          ) : (
            <p style={{ fontSize: 12, color: "#646970", margin: 0 }}>Theme image shipped with the site. Alt text is set where it&apos;s used.</p>
          )}
          <label style={{ display: "grid", gap: 2 }}>File URL<input type="text" readOnly value={focus.url} onFocus={(e) => e.target.select()} /></label>
          {focus.id && focus.mimeType.startsWith("image/") && focus.mimeType !== "image/svg+xml" && (
            <button type="button" className="wpa-btn" onClick={() => setEditing(focus)}>Edit image (crop, rotate)</button>
          )}
          {focus.id && (
            <button
              type="button"
              className="wpa-btn-link danger"
              onClick={async () => {
                if (!confirm("Delete this file permanently? Posts using it will show a broken image.")) return;
                await deleteMedia(focus.id!);
                setItems((it) => it?.filter((m) => m.id !== focus.id) ?? null);
                setFocus(null);
              }}
            >
              Delete permanently
            </button>
          )}
        </aside>
      )}
      {editing && (
        <ImageEditor
          item={editing}
          onClose={() => setEditing(null)}
          onSave={async (file, replace) => {
            const added = await uploadFile(file, blob);
            if (replace && editing.id && added.id) {
              const r = await replaceMediaWith(editing.id, added.id);
              const url = (r.ok && "url" in r && r.url) || editing.url;
              const updated = { ...editing, url: `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`, size: added.size, width: added.width, height: added.height };
              setItems((it) => it?.map((m) => (m.id === editing.id ? { ...updated, url } : m)) ?? null);
              setFocus(updated);
            } else {
              setItems((it) => [added, ...(it ?? [])]);
              setFocus(added);
            }
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

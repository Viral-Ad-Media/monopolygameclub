"use client";

import { useState } from "react";
import type { MediaItem } from "@/app/admin/media-actions";
import { IconClose } from "./icons";
import { MediaLibrary } from "./media-library";

export type PickedMedia = { url: string; alt: string };

export function MediaPicker({ multiple = false, onPick, onClose }: { multiple?: boolean; onPick: (m: PickedMedia[]) => void; onClose: () => void }) {
  const [sel, setSel] = useState<MediaItem[]>([]);
  return (
    <div className="wpa-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wpa-modal" role="dialog" aria-label={multiple ? "Create gallery" : "Select or upload media"}>
        <div className="wpa-modal-head">
          <h2>{multiple ? "Choose images" : "Select or Upload Media"}</h2>
          <button className="wpe-icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>
        </div>
        <div className="wpa-modal-body">
          <MediaLibrary selectable multiple={multiple} onSelectionChange={setSel} />
        </div>
        <div className="wpa-modal-foot">
          <span style={{ marginRight: "auto", color: "#646970", alignSelf: "center" }}>{sel.length} selected</span>
          <button className="wpa-btn wpa-btn-primary" disabled={!sel.length} onClick={() => onPick(sel.map((m) => ({ url: m.url, alt: m.alt })))}>
            {multiple ? "Insert gallery" : "Select"}
          </button>
        </div>
      </div>
    </div>
  );
}

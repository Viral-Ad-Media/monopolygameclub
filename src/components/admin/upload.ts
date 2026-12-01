"use client";

import { upload } from "@vercel/blob/client";
import { registerBlobMedia, uploadMedia, type MediaItem } from "@/app/admin/media-actions";

async function dimensions(file: Blob): Promise<{ width: number | null; height: number | null }> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return { width: null, height: null };
  try {
    const bmp = await createImageBitmap(file);
    const d = { width: bmp.width, height: bmp.height };
    bmp.close();
    return d;
  } catch {
    return { width: null, height: null };
  }
}

/** Uploads one file: straight to Vercel Blob when it's set up, otherwise to the database (4 MB max). */
export async function uploadFile(file: File, blob: boolean): Promise<MediaItem> {
  const { width, height } = await dimensions(file);
  if (blob) {
    const res = await upload(file.name, file, { access: "public", handleUploadUrl: "/api/media/blob", contentType: file.type });
    const r = await registerBlobMedia({ url: res.url, filename: file.name, mimeType: file.type, size: file.size, width, height });
    if (!r.ok) throw new Error(r.error);
    return r.item;
  }
  const fd = new FormData();
  fd.set("file", file);
  if (width) fd.set("width", String(width));
  if (height) fd.set("height", String(height));
  const r = await uploadMedia(fd);
  if (!r.ok) throw new Error(r.error);
  return r.item;
}

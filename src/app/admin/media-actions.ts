"use server";

import { desc, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { del } from "@vercel/blob";
import { db } from "@/db";
import { affiliateProduct, media } from "@/db/schema";
import { CONTENT_TAG } from "@/lib/content";
import { listImages } from "@/lib/images";
import { ALLOWED_TYPES, MAX_DB_UPLOAD, blobEnabled, mediaUrl, safeFilename } from "@/lib/media";
import { requireCap } from "@/lib/session";

export type MediaItem = { id: number | null; url: string; filename: string; alt: string; caption: string; mimeType: string; size: number; width: number | null; height: number | null; createdAt: string | null; bundled: boolean };

export async function listMedia(): Promise<MediaItem[]> {
  await requireCap("upload_files", "action");
  const rows = await db
    .select({ id: media.id, filename: media.filename, url: media.url, alt: media.alt, caption: media.caption, mimeType: media.mimeType, size: media.size, width: media.width, height: media.height, createdAt: media.createdAt })
    .from(media)
    .orderBy(desc(media.createdAt));
  const uploaded: MediaItem[] = rows.map((r) => ({ ...r, url: mediaUrl(r), createdAt: r.createdAt.toISOString(), bundled: false }));
  const bundled: MediaItem[] = (await listImages()).map((url) => ({
    id: null, url, filename: url.split("/").pop()!, alt: url.split("/").pop()!.replace(/\.[a-z]+$/i, "").replace(/[-_]+/g, " "), caption: "", mimeType: "image/" + (url.split(".").pop() ?? "jpeg"), size: 0, width: null, height: null, createdAt: null, bundled: true,
  }));
  return [...uploaded, ...bundled];
}

export async function uploadMedia(formData: FormData): Promise<{ ok: true; item: MediaItem } | { ok: false; error: string }> {
  const user = await requireCap("upload_files", "action");
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Choose a file to upload." };
  if (!ALLOWED_TYPES.includes(file.type)) return { ok: false, error: `${file.name}: this file type isn't allowed.` };
  if (file.size > MAX_DB_UPLOAD) {
    return { ok: false, error: `${file.name} is larger than 4 MB. Connect Vercel Blob storage (BLOB_READ_WRITE_TOKEN) to upload big files.` };
  }
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const width = Number(formData.get("width")) || null;
  const height = Number(formData.get("height")) || null;
  const [row] = await db
    .insert(media)
    .values({ filename: safeFilename(file.name), mimeType: file.type, size: file.size, width, height, data, alt: String(formData.get("alt") || ""), uploadedBy: user.id })
    .returning();
  return { ok: true, item: { ...row, url: mediaUrl(row), createdAt: row.createdAt.toISOString(), bundled: false } };
}

/** Records a file the browser already uploaded to Vercel Blob. */
export async function registerBlobMedia(input: { url: string; filename: string; mimeType: string; size: number; width: number | null; height: number | null }): Promise<{ ok: true; item: MediaItem } | { ok: false; error: string }> {
  const user = await requireCap("upload_files", "action");
  if (!blobEnabled() || !/^https:\/\/[a-z0-9.-]+\.blob\.vercel-storage\.com\//i.test(input.url)) return { ok: false, error: "Invalid upload." };
  const [row] = await db
    .insert(media)
    .values({ filename: safeFilename(input.filename), mimeType: input.mimeType, size: input.size, width: input.width, height: input.height, url: input.url, uploadedBy: user.id })
    .returning();
  return { ok: true, item: { ...row, url: mediaUrl(row), createdAt: row.createdAt.toISOString(), bundled: false } };
}

export async function updateMedia(id: number, patch: { alt?: string; caption?: string }) {
  await requireCap("upload_files", "action");
  await db.update(media).set({ alt: (patch.alt ?? "").slice(0, 300), caption: (patch.caption ?? "").slice(0, 500) }).where(eq(media.id, id));
  return { ok: true };
}

/** After crop/rotate: replace the original file's contents with an edited copy, then drop the copy. */
export async function replaceMediaWith(originalId: number, editedId: number) {
  await requireCap("upload_files", "action");
  const [edited] = await db.select().from(media).where(eq(media.id, editedId));
  const [orig] = await db.select().from(media).where(eq(media.id, originalId));
  if (!edited || !orig) return { ok: false };
  const common = { mimeType: edited.mimeType, size: edited.size, width: edited.width, height: edited.height };
  if (!orig.url && edited.data) {
    // Database files keep their /media/id/name URL, so posts using it stay valid.
    await db.update(media).set({ ...common, data: edited.data }).where(eq(media.id, orig.id));
  } else {
    await db.update(media).set({ ...common, url: edited.url, data: edited.data }).where(eq(media.id, orig.id));
    const oldUrl = mediaUrl(orig);
    const newUrl = edited.url ?? `/media/${orig.id}/${orig.filename}`;
    await db.update(affiliateProduct).set({ imageUrl: newUrl }).where(eq(affiliateProduct.imageUrl, oldUrl));
    if (orig.url && blobEnabled()) {
      try { await del(orig.url); } catch {}
    }
  }
  await db.delete(media).where(eq(media.id, edited.id));
  updateTag(CONTENT_TAG);
  const [now] = await db.select().from(media).where(eq(media.id, orig.id));
  return { ok: true, url: mediaUrl(now) };
}

export async function deleteMedia(id: number) {
  await requireCap("upload_files", "action");
  const [m] = await db.select().from(media).where(eq(media.id, id));
  if (!m) return { ok: true };
  if (m.url && blobEnabled()) {
    try { await del(m.url); } catch {}
  }
  await db.delete(media).where(eq(media.id, id));
  return { ok: true };
}

export async function mediaConfig() {
  await requireCap("upload_files", "action");
  return { blob: blobEnabled() };
}

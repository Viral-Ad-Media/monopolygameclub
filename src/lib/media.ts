import "server-only";

export const MAX_DB_UPLOAD = 4 * 1024 * 1024; // 4 MB, stored in the database
export const MAX_BLOB_UPLOAD = 100 * 1024 * 1024; // 100 MB, via Vercel Blob
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/svg+xml", "application/pdf", "video/mp4", "video/webm"];

export const blobEnabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export function safeFilename(name: string) {
  const clean = name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return clean || "file";
}

/** Public URL of a media row. */
export function mediaUrl(m: { id: number; filename: string; url: string | null }) {
  return m.url ?? `/media/${m.id}/${m.filename}`;
}

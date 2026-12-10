import "server-only";
export const REDIRECTS_TAG = "redirects";

/** Kept so the admin actions that call it don't change. The rules are cached under REDIRECTS_TAG now (src/lib/redirect-rules.ts). */
export function invalidateRedirects() {}

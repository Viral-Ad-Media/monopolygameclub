/**
 * The public address of the site, used for the sitemap, robots.txt, canonical,
 * Open Graph and structured-data URLs. Kept free of imports so next.config.ts
 * can use it too.
 */
export const PRODUCTION_URL = "https://monopolygameclub.com";

/** Vercel's own address for the production deployment. It serves the same site, so it redirects to the real domain. */
export const VERCEL_PRODUCTION_HOST = "monopolygameclub.vercel.app";

function toOrigin(value: string | undefined) {
  if (!value?.trim()) return null;
  const raw = /^https?:\/\//.test(value.trim()) ? value.trim() : `https://${value.trim()}`;
  try {
    const url = new URL(raw);
    // A *.vercel.app address is never the public one, even if it was set by mistake.
    if (url.hostname.endsWith(".vercel.app")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * NEXT_PUBLIC_SITE_URL wins (http://localhost:3000 in development). On Vercel,
 * VERCEL_PROJECT_PRODUCTION_URL is the project's production custom domain.
 * Anything on vercel.app is ignored, and the real domain is the fallback.
 */
export function resolveSiteUrl() {
  return (
    toOrigin(process.env.NEXT_PUBLIC_SITE_URL) ??
    toOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    PRODUCTION_URL
  );
}

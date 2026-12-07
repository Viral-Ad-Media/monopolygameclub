/**
 * Fixed redirects for URLs from the old WordPress site. next.config.ts serves
 * them, and the sitemap leaves out any page that one of them redirects away from.
 */
export const LEGACY_PAGE_REDIRECTS = [
  { source: "/2021/05/25/chess-game-understanding-chess-pieces", destination: "/chess-game-understanding-chess-pieces", permanent: true },
  { source: "/monopoly-2", destination: "/monopoly", permanent: true },
  { source: "/category/:slug", destination: "/:slug", permanent: true },
  { source: "/feed", destination: "/blog", permanent: false },
  { source: "/wp-admin/:path*", destination: "/admin", permanent: false },
  { source: "/wp-login.php", destination: "/admin/login", permanent: false },
  { source: "/:slug/amp", destination: "/:slug", permanent: true },
];

/**
 * Sitemap addresses that WordPress, Yoast and Rank Math used. Search engines
 * still have them on file, so they all point to the one sitemap now.
 */
export const LEGACY_SITEMAP_REDIRECTS = [
  // Index files: Yoast / Rank Math, WordPress core, gzip and plugin variants.
  "/sitemap_index.xml",
  "/sitemap-index.xml",
  "/sitemap_index.xml.gz",
  "/sitemap.xml.gz",
  "/sitemaps.xml",
  "/sitemap1.xml",
  "/wp-sitemap.xml",
  "/wp-sitemap.xsl",
  "/wp-sitemap-index.xsl",
  "/main-sitemap.xsl",
  // Yoast / Rank Math child sitemaps: post-sitemap.xml, page-sitemap2.xml, post_tag-sitemap.xml, ...
  "/:name([A-Za-z0-9_]+-sitemap\\d*\\.xml)",
  // WordPress core child sitemaps: wp-sitemap-posts-post-1.xml, wp-sitemap-taxonomies-category-1.xml, ...
  "/:name(wp-sitemap-.+\\.xml)",
].map((source) => ({ source, destination: "/sitemap.xml", permanent: true }));

/** Exact paths (lowercase, no trailing slash) that redirect, so the sitemap can skip them. */
export const LEGACY_REDIRECTED_PATHS = new Set(
  LEGACY_PAGE_REDIRECTS.filter((r) => !r.source.includes(":")).map((r) => r.source.toLowerCase()),
);

import type { NextConfig } from "next";
import { LEGACY_PAGE_REDIRECTS, LEGACY_SITEMAP_REDIRECTS } from "./src/lib/legacy-redirects";
import { VERCEL_PRODUCTION_HOST, resolveSiteUrl } from "./src/lib/site-url";

const nextConfig: NextConfig = {
  images: {
    // Vercel bills each generated image variant. Keep a variant for 31 days once it has
    // been made. The default is far shorter, so the same images were regenerated all month.
    minimumCacheTTL: 2678400,
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Media uploads go through a server action when Vercel Blob isn't set up.
    serverActions: { bodySizeLimit: "4.4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    const siteUrl = resolveSiteUrl();
    // Send the vercel.app address to the real domain so search engines only see
    // one copy of the site. /admin and /api stay put so signing in keeps working
    // wherever BETTER_AUTH_URL points.
    // (resolveSiteUrl never returns a vercel.app address, so this can't loop.)
    const onVercelHost = [{ type: "host" as const, value: VERCEL_PRODUCTION_HOST }];
    const hostRedirects = [
      { source: "/", destination: `${siteUrl}/`, permanent: true, has: onVercelHost },
      { source: "/:path((?!admin(?:/|$)|api/|_next/).+)", destination: `${siteUrl}/:path`, permanent: true, has: onVercelHost },
    ];
    // Keep links (and sitemap URLs) from the old WordPress site working.
    return [...hostRedirects, ...LEGACY_SITEMAP_REDIRECTS, ...LEGACY_PAGE_REDIRECTS];
  },
};

export default nextConfig;

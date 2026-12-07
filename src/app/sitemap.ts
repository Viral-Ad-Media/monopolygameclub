import type { MetadataRoute } from "next";
import { getAllSlugs, getRedirectSources } from "@/lib/content";
import { LEGACY_REDIRECTED_PATHS } from "@/lib/legacy-redirects";
import { site } from "@/lib/site";

/**
 * Lists only final, canonical URLs on the production domain: one entry per
 * path, and nothing that the redirect manager or the old-WordPress redirects
 * send somewhere else.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [items, redirectSources] = await Promise.all([getAllSlugs(), getRedirectSources().catch(() => [])]);
  const redirected = new Set([...LEGACY_REDIRECTED_PATHS, ...redirectSources]);

  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();
  const add = (path: string, extra: Omit<MetadataRoute.Sitemap[number], "url">) => {
    const key = path.toLowerCase();
    if (seen.has(key) || (path !== "/" && redirected.has(key))) return;
    seen.add(key);
    entries.push({ url: `${site.url}${path}`, ...extra });
  };

  add("/", { changeFrequency: "weekly", priority: 1 });
  add("/blog", { changeFrequency: "weekly", priority: 0.8 });
  add("/privacy-policy", { changeFrequency: "yearly", priority: 0.2 });
  for (const i of items) add(`/${i.slug}`, { lastModified: i.updatedAt });
  return entries;
}

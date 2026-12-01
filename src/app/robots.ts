import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/options";
import { site } from "@/lib/site";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { reading } = await getSettings();
  if (!reading.searchEngineVisible) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}

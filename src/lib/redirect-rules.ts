import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { permanentRedirect, redirect as temporaryRedirect } from "next/navigation";
import { db } from "@/db";
import { redirect } from "@/db/schema";
import { REDIRECTS_TAG } from "@/lib/redirects";

const normalize = (path: string) => (path.replace(/(.)\/+$/, "$1") || "/").toLowerCase();

async function rules() {
  "use cache";
  cacheTag(REDIRECTS_TAG);
  cacheLife("days");
  const rows = await db
    .select({ source: redirect.source, destination: redirect.destination, statusCode: redirect.statusCode })
    .from(redirect);
  return rows.map((r) => ({ ...r, source: normalize(r.source) }));
}

export type RedirectRule = Awaited<ReturnType<typeof rules>>[number];

/**
 * The redirect manager rule for a path, or null.
 *
 * The proxy used to look the path up for each page view, which started a function even
 * when the page itself came from the cache. Rules are now applied where a URL is resolved:
 * while a page renders (followRedirect below) and in the catch-all for deeper legacy URLs
 * (src/app/[slug]/[...rest]/route.ts). Rendering is cached, so the lookup runs once per URL.
 * Saving a redirect in the admin refreshes REDIRECTS_TAG, which re-renders affected URLs.
 * Hit counts are no longer recorded.
 */
export async function findRedirectRule(path: string): Promise<RedirectRule | null> {
  const source = normalize(path);
  try {
    const rule = (await rules()).find((r) => r.source === source);
    if (!rule || !rule.destination || normalize(rule.destination) === source) return null;
    return rule;
  } catch (e) {
    console.error("Redirects: couldn't load the redirect table.", e);
    return null;
  }
}

/** For pages: leaves through the rule for this path if there is one, otherwise returns. */
export async function followRedirect(path: string) {
  const rule = await findRedirectRule(path);
  if (!rule) return;
  if (rule.statusCode === 301 || rule.statusCode === 308) permanentRedirect(rule.destination);
  temporaryRedirect(rule.destination);
}

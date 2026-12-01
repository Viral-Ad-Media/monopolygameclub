import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { redirect } from "@/db/schema";

export const REDIRECTS_TAG = "redirects";

type Cache = { at: number; map: Map<string, { id: number; destination: string; statusCode: number }> };
// Kept on globalThis so the proxy and server actions share it within one server process.
const store = globalThis as unknown as { __mgcRedirects?: Cache | null };

/** Clears this server's copy after a redirect changes. The proxy may run in its own process, so it also refreshes every 10 seconds. */
export function invalidateRedirects() {
  store.__mgcRedirects = null;
}

/** Looks up a redirect for a path. The table is cached in memory for 10 seconds per server instance. */
export async function findRedirect(path: string) {
  let cache = store.__mgcRedirects;
  if (!cache || Date.now() - cache.at > 10_000) {
    try {
      const rows = await db.select().from(redirect);
      cache = store.__mgcRedirects = { at: Date.now(), map: new Map(rows.map((r) => [r.source.toLowerCase(), r])) };
    } catch (e) {
      console.error("Redirects: couldn't load the redirect table.", e);
      cache = store.__mgcRedirects = { at: Date.now(), map: new Map() };
    }
  }
  const key = (path.replace(/(.)\/+$/, "$1") || "/").toLowerCase();
  return cache.map.get(key) ?? null;
}

export function countHit(id: number) {
  db.update(redirect).set({ hits: sql`${redirect.hits} + 1` }).where(eq(redirect.id, id)).catch(() => {});
}

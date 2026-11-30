import "server-only";
import { inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { option } from "@/db/schema";
import { DEFAULT_MIN_SCORE } from "./seo";

export const OPTIONS_TAG = "options";

export type MenuItem = { label: string; href: string };
export type Widget =
  | { type: "text"; title: string; text: string }
  | { type: "links"; title: string; links: MenuItem[] }
  | { type: "games"; title: string }
  | { type: "recent"; title: string; count: number };

export type Settings = {
  general: { siteTitle: string; tagline: string; description: string };
  reading: { postsPerPage: number; searchEngineVisible: boolean };
  discussion: { commentsEnabled: boolean; moderation: boolean; closeAfterDays: number };
  seo: { minScore: number; enforce: boolean; siteHost: string };
  menus: { header: MenuItem[]; footer: MenuItem[] };
  widgets: { footer: Widget[] };
};

export const DEFAULT_SETTINGS: Settings = {
  general: {
    siteTitle: "Monopoly Game Club",
    tagline: "Board game rules, strategy and tips",
    description:
      "Rules, strategy and history for Monopoly and the world's favourite board games, from chess and Catan to Scrabble, Risk and Ticket to Ride.",
  },
  reading: { postsPerPage: 12, searchEngineVisible: true },
  discussion: { commentsEnabled: true, moderation: true, closeAfterDays: 0 },
  seo: { minScore: DEFAULT_MIN_SCORE, enforce: true, siteHost: "monopolygameclub.com" },
  menus: {
    header: [
      { label: "Monopoly", href: "/monopoly" },
      { label: "Chess", href: "/chess" },
      { label: "Catan", href: "/catan" },
      { label: "Scrabble", href: "/scrabble" },
      { label: "All games", href: "/#games" },
    ],
    footer: [
      { label: "Blog", href: "/blog" },
      { label: "Privacy policy", href: "/privacy-policy" },
      { label: "Sitemap", href: "/sitemap.xml" },
    ],
  },
  widgets: {
    footer: [{ type: "games", title: "Games" }],
  },
};

type Key = keyof Settings;

async function readOptions(keys: Key[]) {
  const rows = await db.select().from(option).where(inArray(option.key, keys));
  const out = {} as Settings;
  for (const k of keys) {
    const row = rows.find((r) => r.key === k);
    // Merge so new fields get defaults when older settings are stored.
    const def = DEFAULT_SETTINGS[k];
    (out as Record<Key, unknown>)[k] = Array.isArray(def) || typeof def !== "object"
      ? (row?.value ?? def)
      : { ...def, ...((row?.value as object) ?? {}) };
  }
  return out;
}

/** Cached for the public site. */
export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheLife("hours");
  cacheTag(OPTIONS_TAG);
  try {
    return await readOptions(Object.keys(DEFAULT_SETTINGS) as Key[]);
  } catch {
    // Table missing (e.g. build before migrations): fall back to defaults.
    return DEFAULT_SETTINGS;
  }
}

/** Uncached, for the admin and server actions. */
export async function getSettingsFresh(): Promise<Settings> {
  return readOptions(Object.keys(DEFAULT_SETTINGS) as Key[]);
}

export async function setOption<K extends Key>(key: K, value: Settings[K]) {
  await db
    .insert(option)
    .values({ key, value })
    .onConflictDoUpdate({ target: option.key, set: { value, updatedAt: sql`now()` } });
}

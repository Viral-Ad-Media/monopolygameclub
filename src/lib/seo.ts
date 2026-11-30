/**
 * Rank Math-style content analysis. Pure functions, so the editor runs it live in
 * the browser and the server runs the same checks before it allows publishing.
 *
 * The checks follow the rules in the team's Rank Math workflow: focus keyword in
 * the SEO title, meta description, URL, opening and subheadings, keyword density,
 * content length, internal and external links, image alt text and readability.
 */
import { Marked } from "marked";

export type TestStatus = "good" | "ok" | "bad";
export type TestGroup = "basic" | "additional" | "title" | "readability";

export type SeoTest = {
  id: string;
  group: TestGroup;
  label: string;
  status: TestStatus;
  message: string;
  weight: number;
  earned: number;
};

export type SeoInput = {
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  excerpt?: string | null;
  slug: string;
  body: string;
  focusKeyword?: string | null;
  secondaryKeywords?: string | null;
  coverImage?: string | null;
  coverAlt?: string | null;
  /** Focus keywords already used by other posts (lowercase). */
  usedKeywords?: string[];
  /** The site's own host, so absolute links to it count as internal. */
  siteHost?: string;
};

export type SeoResult = {
  score: number;
  tests: SeoTest[];
  wordCount: number;
  density: number;
  keyword: string;
};

export const GROUP_LABELS: Record<TestGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title readability",
  readability: "Content readability",
};

export const DEFAULT_MIN_SCORE = 80;

const POWER_WORDS = [
  "ultimate", "essential", "proven", "complete", "easy", "simple", "best", "expert", "secret", "secrets",
  "powerful", "smart", "smartest", "winning", "master", "mastering", "quick", "fast", "effortless",
  "definitive", "official", "free", "instant", "surprising", "unbeatable", "genius", "clever", "crucial",
  "vital", "brilliant", "amazing", "remarkable", "foolproof", "guaranteed", "classic", "legendary",
  "beginner", "beginners", "pro", "killer", "top", "insider", "must-know", "hidden", "boost", "win",
];
const SENTIMENT_WORDS = [
  "best", "win", "winning", "easy", "fun", "great", "love", "perfect", "amazing", "brilliant", "smart",
  "worst", "avoid", "mistakes", "never", "stop", "fail", "lose", "losing", "bad", "dangerous", "deadly",
  "happy", "powerful", "proven", "ultimate", "simple", "clever", "beat", "dominate", "crush",
];

const md = new Marked({ gfm: true });

/** Strip shortcodes like [product id=1] or [gallery ...] so they don't count as prose. */
function stripShortcodes(text: string) {
  return text.replace(/^\s*\[\/?(product|gallery|button|columns|column)\b[^\]]*\]\s*$/gim, "");
}

export function markdownToHtml(body: string) {
  return md.parse(stripShortcodes(body), { async: false }) as string;
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

export function htmlToText(html: string) {
  return decode(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(text: string) {
  return text.match(/[a-z0-9]+(?:['-][a-z0-9]+)*/gi)?.length ?? 0;
}

const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function keywordSlug(s: string) {
  return norm(s).replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

function phraseRe(keyword: string, flags = "gi") {
  const pattern = norm(keyword).split(" ").filter(Boolean).map(escapeRe).join("[\\s-]+");
  return new RegExp(`(^|[^a-z0-9])${pattern}(?=$|[^a-z0-9])`, flags);
}

export function countPhrase(text: string, keyword: string) {
  if (!keyword.trim()) return 0;
  return text.match(phraseRe(keyword))?.length ?? 0;
}

export function containsPhrase(text: string, keyword: string) {
  return Boolean(keyword.trim()) && phraseRe(keyword, "i").test(text);
}

export function parseKeywords(focus?: string | null, secondary?: string | null) {
  const all = [focus ?? "", ...(secondary ?? "").split(",")].map((k) => k.trim()).filter(Boolean);
  const seen = new Set<string>();
  return all.filter((k) => !seen.has(norm(k)) && seen.add(norm(k)));
}

function syllables(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

/** Flesch reading ease (0-100+, higher is easier). */
export function fleschScore(text: string) {
  const sentences = text.split(/[.!?]+(?:\s|$)/).filter((s) => countWords(s) > 0);
  const words = text.match(/[a-z]+(?:'[a-z]+)?/gi) ?? [];
  if (!sentences.length || !words.length) return 0;
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  return 206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syl / words.length);
}

function lengthTier(words: number) {
  if (words >= 2500) return 1;
  if (words >= 2000) return 0.7;
  if (words >= 1500) return 0.6;
  if (words >= 1000) return 0.4;
  if (words >= 600) return 0.2;
  return 0;
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const keywords = parseKeywords(input.focusKeyword, input.secondaryKeywords);
  const kw = keywords[0] ?? "";
  const secondary = keywords.slice(1);
  const html = markdownToHtml(input.body);
  const text = htmlToText(html);
  const words = countWords(text);
  const seoTitle = (input.seoTitle || input.title || "").trim();
  const meta = (input.seoDescription || input.excerpt || "").trim();
  const tests: SeoTest[] = [];

  const add = (
    id: string,
    group: TestGroup,
    label: string,
    weight: number,
    fraction: number,
    message: string,
  ) => {
    const status: TestStatus = fraction >= 1 ? "good" : fraction > 0 ? "ok" : "bad";
    tests.push({ id, group, label, status, message, weight, earned: Math.round(weight * fraction * 10) / 10 });
  };

  if (!kw) {
    return {
      score: 0,
      wordCount: words,
      density: 0,
      keyword: "",
      tests: [
        {
          id: "focus_keyword",
          group: "basic",
          label: "Focus keyword",
          status: "bad",
          message: "Add a focus keyword to analyse this post. Separate extra keywords with commas.",
          weight: 100,
          earned: 0,
        },
      ],
    };
  }

  /* ---------- Basic SEO ---------- */
  const inTitle = containsPhrase(seoTitle, kw);
  add("kw_title", "basic", "Focus keyword in SEO title", 10, inTitle ? 1 : 0,
    inTitle ? "Hurray! You're using the focus keyword in the SEO title." : "Add the focus keyword to the SEO title.");

  const inMeta = containsPhrase(meta, kw);
  add("kw_meta", "basic", "Focus keyword in meta description", 5, inMeta ? 1 : 0,
    inMeta ? "Focus keyword used inside the meta description." : "Add the focus keyword to the meta description.");

  const slugHasKw = input.slug.toLowerCase().includes(keywordSlug(kw));
  add("kw_url", "basic", "Focus keyword in URL", 5, slugHasKw ? 1 : 0,
    slugHasKw ? "Focus keyword used in the URL." : "Use the focus keyword in the URL slug.");

  const opening = text.slice(0, Math.max(300, Math.ceil(text.length * 0.1)));
  const inIntro = containsPhrase(opening, kw);
  add("kw_intro", "basic", "Focus keyword at the beginning of the content", 5, inIntro ? 1 : 0,
    inIntro ? "Focus keyword appears in the first 10% of the content." : "Use the focus keyword near the beginning of the content.");

  const inContent = containsPhrase(text, kw);
  add("kw_content", "basic", "Focus keyword in the content", 4, inContent ? 1 : 0,
    inContent ? "Focus keyword found in the content." : "The focus keyword doesn't appear in the content yet.");

  const tier = lengthTier(words);
  add("content_length", "basic", "Content length", 8, tier,
    tier >= 1
      ? `Content is ${words} words long. Good job!`
      : `Content is ${words} words long. ${words < 600 ? "Write at least 600 words." : "Aim for 2,500 words for full marks."}`);

  const metaLen = meta.length;
  const metaOk = metaLen >= 120 && metaLen <= 160 ? 1 : metaLen >= 80 && metaLen <= 175 ? 0.5 : 0;
  add("meta_length", "basic", "Meta description length", 4, metaOk,
    metaLen === 0 ? "Write a meta description (120 to 160 characters)." : `Meta description is ${metaLen} characters. ${metaOk === 1 ? "Perfect." : "Aim for 120 to 160."}`);

  const titleLen = seoTitle.length;
  const titleOk = titleLen >= 30 && titleLen <= 60 ? 1 : titleLen > 0 && titleLen <= 70 ? 0.5 : 0;
  add("title_length", "basic", "SEO title length", 4, titleOk,
    `SEO title is ${titleLen} characters. ${titleOk === 1 ? "Good length." : "Keep it between 30 and 60 so Google shows it in full."}`);

  /* ---------- Additional ---------- */
  const headings = [...html.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => htmlToText(m[2]));
  const kwHeading = headings.some((h) => containsPhrase(h, kw));
  add("kw_subheading", "additional", "Focus keyword in subheadings", 5, kwHeading ? 1 : 0,
    kwHeading ? "Focus keyword found in a subheading (H2-H4)." : "Use the focus keyword in at least one H2 or H3 heading.");

  const alts = [...html.matchAll(/<img\b[^>]*\balt=["']([^"']*)["'][^>]*>/gi)].map((m) => decode(m[1]));
  if (input.coverImage && input.coverAlt) alts.push(input.coverAlt);
  const kwAlt = alts.some((a) => containsPhrase(a, kw));
  add("kw_alt", "additional", "Focus keyword in image alt text", 4, kwAlt ? 1 : 0,
    kwAlt ? "Focus keyword found in image alt text." : "Add an image with the focus keyword in its alt text.");

  const kwCount = keywords.reduce((n, k) => n + countPhrase(text, k), 0);
  const density = words ? Math.round((kwCount / words) * 10000) / 100 : 0;
  const densityFrac = density >= 1 && density <= 2.5 ? 1 : (density >= 0.5 && density < 1) || (density > 2.5 && density <= 3) ? 0.5 : 0;
  add("kw_density", "additional", "Keyword density", 6, densityFrac,
    `Keyword density is ${density}%. The focus keyword and combination appear ${kwCount} times. ${densityFrac === 1 ? "" : density > 2.5 ? "That's too many: aim for 1 to 2.5%." : "Aim for 1 to 2.5%."}`.trim());

  const urlLen = input.slug.length + 1;
  add("url_length", "additional", "URL length", 2, urlLen <= 75 ? 1 : 0,
    urlLen <= 75 ? `URL is ${urlLen} characters long. Kudos!` : `URL is ${urlLen} characters. Keep it under 75.`);

  const links = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)].map((m) => ({ tag: m[0], href: m[1] }));
  const host = (input.siteHost ?? "").replace(/^www\./, "").toLowerCase();
  const isInternal = (href: string) =>
    href.startsWith("/") || href.startsWith("#") || (!!host && new RegExp(`^https?://(www\\.)?${escapeRe(host)}`, "i").test(href));
  const external = links.filter((l) => /^https?:\/\//i.test(l.href) && !isInternal(l.href));
  const followExternal = external.some((l) => !/rel=["'][^"']*(nofollow|sponsored)/i.test(l.tag));
  add("external_links", "additional", "External links", 4, followExternal ? 1 : external.length ? 0.5 : 0,
    followExternal ? "You're linking to external resources." : external.length ? "External links are all nofollow. Add one followed link to a trusted source." : "Link out to at least one trusted external source.");

  const internalCount = links.filter((l) => isInternal(l.href) && !l.href.startsWith("#")).length;
  add("internal_links", "additional", "Internal links", 5, internalCount ? 1 : 0,
    internalCount ? `You're linking to ${internalCount} other page${internalCount > 1 ? "s" : ""} on this site.` : "Add internal links to related articles.");

  const reused = (input.usedKeywords ?? []).includes(norm(kw));
  add("kw_unique", "additional", "Focus keyword not used before", 4, reused ? 0 : 1,
    reused ? "You've used this focus keyword on another post. Pick a unique one." : "You haven't used this focus keyword before.");

  if (secondary.length) {
    const found = secondary.filter((k) => containsPhrase(text, k));
    add("secondary_kw", "additional", "Secondary keywords in the content", 3, found.length / secondary.length,
      found.length === secondary.length ? "All secondary keywords appear in the content." : `Use these in the content: ${secondary.filter((k) => !found.includes(k)).join(", ")}.`);
  } else {
    add("secondary_kw", "additional", "Secondary keywords", 3, 0, "Add a secondary keyword (comma separated) and use it in the content.");
  }

  /* ---------- Title readability ---------- */
  const pos = norm(seoTitle).indexOf(norm(kw));
  const atStart = pos >= 0 && pos <= seoTitle.length / 2;
  add("kw_title_start", "title", "Focus keyword at the start of the title", 3, atStart ? 1 : 0,
    atStart ? "Focus keyword is near the beginning of the SEO title." : "Move the focus keyword to the first half of the SEO title.");

  const titleWords = norm(seoTitle).split(/[^a-z0-9'-]+/);
  const hasNumber = /\d/.test(seoTitle);
  add("title_number", "title", "Number in the title", 2, hasNumber ? 1 : 0,
    hasNumber ? "You're using a number in the SEO title." : "Titles with a number (like 7 tips or 2026) tend to get more clicks.");
  const hasPower = titleWords.some((w) => POWER_WORDS.includes(w));
  add("title_power", "title", "Power word in the title", 2, hasPower ? 1 : 0,
    hasPower ? "Your title contains a power word." : "Add a power word (like ultimate, proven or easy) to the title.");
  const hasSentiment = titleWords.some((w) => SENTIMENT_WORDS.includes(w));
  add("title_sentiment", "title", "Sentiment in the title", 1, hasSentiment ? 1 : 0,
    hasSentiment ? "Your title has a positive or negative sentiment." : "Titles with an emotional word get more clicks.");

  /* ---------- Content readability ---------- */
  const h2Count = (html.match(/<h2\b/gi) ?? []).length;
  add("structure", "readability", "Table of contents and structure", 2, h2Count >= 3 ? 1 : h2Count > 0 ? 0.5 : 0,
    h2Count >= 3 ? `${h2Count} sections, enough for a table of contents.` : "Split the article into at least three H2 sections.");

  const paras = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => countWords(htmlToText(m[1])));
  const longest = paras.length ? Math.max(...paras) : 0;
  add("short_paragraphs", "readability", "Short paragraphs", 3, longest <= 120 ? 1 : 0,
    longest <= 120 ? "You're using short paragraphs." : `Your longest paragraph is ${longest} words. Keep paragraphs under 120.`);

  const hasMedia = /<img\b/i.test(html) || /\[gallery\b/i.test(input.body) || /youtube\.com|youtu\.be|vimeo\.com/i.test(input.body);
  add("media", "readability", "Images or videos in the content", 4, hasMedia ? 1 : input.coverImage ? 0.5 : 0,
    hasMedia ? "Your content contains images or videos." : "Add an image or video inside the article body.");

  const flesch = Math.round(fleschScore(text));
  add("flesch", "readability", "Reading ease", 3, flesch >= 60 ? 1 : flesch >= 50 ? 0.5 : 0,
    `Flesch reading ease is ${flesch}. ${flesch >= 60 ? "Easy to read." : "Use shorter sentences and simpler words."}`);

  const conclusion = html.match(/<h2\b[^>]*>[^<]*(conclusion|final thoughts|final verdict|wrapping up|summary|the bottom line|faq|frequently asked)[\s\S]*$/i);
  const kwEnd = conclusion ? containsPhrase(htmlToText(conclusion[0]), kw) : containsPhrase(text.slice(-Math.ceil(text.length * 0.15)), kw);
  add("kw_conclusion", "readability", "Focus keyword in the conclusion", 2, kwEnd ? 1 : 0,
    kwEnd ? "Focus keyword used in the closing section." : "Mention the focus keyword again in the last section.");

  const total = tests.reduce((n, t) => n + t.weight, 0);
  const earned = tests.reduce((n, t) => n + t.earned, 0);
  return { score: Math.round((earned / total) * 100), tests, wordCount: words, density, keyword: kw };
}

export function scoreTone(score: number) {
  if (score >= 80) return "good" as const;
  if (score >= 50) return "ok" as const;
  return "bad" as const;
}

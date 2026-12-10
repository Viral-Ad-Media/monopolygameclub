import { findRedirectRule } from "@/lib/redirect-rules";

/**
 * Deeper paths (/a/b, /2019/05/post-name) are not pages on this site. They only exist as
 * redirect manager sources, usually old WordPress URLs. A route handler answers them with
 * a real 301/302 or a real 404, and lets the CDN keep the answer for an hour so repeat
 * requests (mostly crawlers and bots) don't start a function.
 */
const CACHE = "public, max-age=0, s-maxage=3600";

const NOT_FOUND = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found</title></head><body style="font-family:system-ui,sans-serif;max-width:40rem;margin:15vh auto;padding:0 1rem"><h1>Page not found</h1><p>That page doesn't exist. <a href="/">Go to the home page</a>.</p></body></html>`;

export async function GET(request: Request, { params }: RouteContext<"/[slug]/[...rest]">) {
  const { slug, rest } = await params;
  const rule = await findRedirectRule(`/${[slug, ...rest].join("/")}`);
  if (rule) {
    return new Response(null, {
      status: rule.statusCode,
      headers: { Location: new URL(rule.destination, request.url).toString(), "Cache-Control": CACHE },
    });
  }
  return new Response(NOT_FOUND, {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": CACHE, "X-Robots-Tag": "noindex" },
  });
}

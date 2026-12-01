import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

// Serves files uploaded to the database (when Vercel Blob isn't configured).
export async function GET(_req: Request, ctx: RouteContext<"/media/[id]/[name]">) {
  const { id } = await ctx.params;
  const [m] = await db.select().from(media).where(eq(media.id, Number(id) || 0));
  if (!m) return new Response("Not found", { status: 404 });
  if (m.url) return Response.redirect(m.url, 302);
  if (!m.data) return new Response("Not found", { status: 404 });
  const bytes = Buffer.from(m.data, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": m.mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=3600",
      ...(m.mimeType === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
    },
  });
}

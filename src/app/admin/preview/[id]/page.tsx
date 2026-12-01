import { notFound } from "next/navigation";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { post } from "@/db/schema";
import { Prose } from "@/components/prose";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Preview" };

async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [p] = await db.select().from(post).where(eq(post.id, Number(id) || 0));
  if (!p) notFound();
  return (
    <div style={{ background: "#fbf7ee", minHeight: "100%" }}>
      <div style={{ background: "#1f2328", color: "#fff", padding: "8px 16px", fontSize: 13 }}>
        Preview of the last saved version · status: {p.status}. Not visible to visitors until published.
      </div>
      <article style={{ maxWidth: 760, margin: "0 auto", padding: "40px 16px", fontFamily: "var(--font-inter), sans-serif" }}>
        <h1 style={{ fontSize: 40, lineHeight: 1.15, fontWeight: 800, margin: "0 0 12px" }}>{p.title}</h1>
        {p.excerpt && <p style={{ fontSize: 19, color: "#57534e" }}>{p.excerpt}</p>}
        {p.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.coverImage} alt={p.coverAlt} style={{ width: "100%", borderRadius: 16, margin: "16px 0 32px" }} />
        )}
        <Prose markdown={p.body} />
      </article>
    </div>
  );
}

export default function PreviewPage(props: PageProps<"/admin/preview/[id]">) {
  return (
    <Suspense fallback={<p style={{ padding: 20 }}>Loading preview…</p>}>
      <Preview params={props.params} />
    </Suspense>
  );
}

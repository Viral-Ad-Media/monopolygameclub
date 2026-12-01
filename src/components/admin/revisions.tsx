import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { post, revision, user as userTable } from "@/db/schema";
import { restoreRevision } from "@/app/admin/actions";
import { Notice, PageHeading, fmtDate, sp } from "./ui";
import { requireUser } from "@/lib/session";

/** Line-based diff (LCS) between two texts. */
function diffLines(a: string, b: string) {
  const A = a.split("\n"), B = b.split("\n");
  const n = A.length, m = B.length;
  if (n * m > 4_000_000) return [{ t: "same" as const, s: "(Too large to compare)" }];
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { t: "same" | "add" | "del"; s: string }[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push({ t: "same", s: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: "del", s: A[i++] });
    else out.push({ t: "add", s: B[j++] });
  }
  while (i < n) out.push({ t: "del", s: A[i++] });
  while (j < m) out.push({ t: "add", s: B[j++] });
  return out;
}

export async function RevisionsScreen({ postId, searchParams }: { postId: number; searchParams: Record<string, string | string[] | undefined> }) {
  await requireUser();
  const [p] = await db.select().from(post).where(eq(post.id, postId));
  if (!p) notFound();
  const revs = await db
    .select({ r: revision, author: userTable.name })
    .from(revision)
    .leftJoin(userTable, eq(revision.authorId, userTable.id))
    .where(and(eq(revision.postId, postId)))
    .orderBy(desc(revision.createdAt));
  const selected = revs.find((x) => x.r.id === Number(sp(searchParams.rev))) ?? revs[1] ?? revs[0];
  const base = p.type === "page" ? "/admin/pages" : "/admin/posts";
  const diff = selected ? diffLines(selected.r.body, p.body) : [];
  const changed = diff.some((d) => d.t !== "same");
  return (
    <>
      <PageHeading title={`Compare Revisions of “${p.title}”`} />
      <p><Link href={`${base}/${p.id}`}>← Return to editor</Link></p>
      {sp(searchParams.error) === "gate" && <Notice kind="error" msg={`That revision scores ${sp(searchParams.score)}/100 on SEO, below the minimum for a published post. Unpublish the post or pick another revision.`} />}
      {revs.length === 0 ? (
        <p className="wpa-empty">No revisions yet. One is saved each time you save.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 280px) minmax(0, 1fr)", gap: 20 }}>
          <div className="wpa-postbox">
            <h2>Revisions ({revs.length})</h2>
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {revs.map(({ r, author }) => (
                <li key={r.id} style={{ borderBottom: "1px solid #eee" }}>
                  <Link href={`?rev=${r.id}`} style={{ display: "block", padding: "8px 12px", textDecoration: "none", background: selected?.r.id === r.id ? "#f0f6fc" : undefined }}>
                    <strong>{fmtDate(r.createdAt, true)}</strong>
                    {r.kind === "autosave" && <span className="wpa-status pending" style={{ marginLeft: 6 }}>Autosave</span>}
                    <div style={{ color: "#646970", fontSize: 12 }}>{author ?? "—"} · {r.body.split(/\s+/).filter(Boolean).length} words</div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {selected && (
            <div className="wpa-postbox" style={{ minWidth: 0 }}>
              <h2>
                <span>{selected.r.title} <span style={{ fontWeight: 400, color: "#646970" }}>({fmtDate(selected.r.createdAt, true)}) compared with the current version</span></span>
                <form action={restoreRevision}>
                  <input type="hidden" name="revisionId" value={selected.r.id} />
                  <button className="wpa-btn wpa-btn-primary">Restore This Revision</button>
                </form>
              </h2>
              <div className="wpa-postbox-body">
                {selected.r.title !== p.title && <p><strong>Title:</strong> <del style={{ background: "#fbe9e9" }}>{selected.r.title}</del> → <ins style={{ background: "#e6f4ea" }}>{p.title}</ins></p>}
                {!changed && <p style={{ color: "#646970" }}>The content is the same as the current version.</p>}
                <pre style={{ whiteSpace: "pre-wrap", fontSize: 12.5, lineHeight: 1.55, margin: 0, maxHeight: "70vh", overflow: "auto" }}>
                  {diff.map((d, i) => (
                    <div key={i} style={{ background: d.t === "add" ? "#e6f4ea" : d.t === "del" ? "#fbe9e9" : undefined, color: d.t === "same" ? "#50575e" : undefined }}>
                      {d.t === "add" ? "+ " : d.t === "del" ? "− " : "  "}{d.s}
                    </div>
                  ))}
                </pre>
                <p style={{ color: "#646970", fontSize: 12 }}>Red lines are in the revision only; green lines are in the current version only.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

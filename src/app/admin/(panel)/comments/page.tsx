import Link from "next/link";
import { and, count, desc, eq, ilike, ne, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { comment, post } from "@/db/schema";
import { moderateComments, replyToComment } from "@/app/admin/settings-actions";
import { CheckAll } from "@/components/admin/check-all";
import { Notice, PageHeading, Pagination, fmtDate, qs, sp } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Comments" };
const PER = 20;

export default async function CommentsPage({ searchParams }: PageProps<"/admin/comments">) {
  await requireCap("moderate_comments");
  const q = await searchParams;
  const status = sp(q.status);
  const s = sp(q.s);
  const page = Math.max(1, Number(sp(q.paged)) || 1);
  const counts = await db.select({ status: comment.status, n: count() }).from(comment).groupBy(comment.status);
  const c = (st: string) => counts.find((x) => x.status === st)?.n ?? 0;
  const where: SQL[] = [status ? eq(comment.status, status as "pending") : ne(comment.status, "trash")];
  if (!status) where.push(ne(comment.status, "spam"));
  if (s) where.push(or(ilike(comment.content, `%${s}%`), ilike(comment.authorName, `%${s}%`), ilike(comment.authorEmail, `%${s}%`))!);
  const [{ n: total }] = await db.select({ n: count() }).from(comment).where(and(...where));
  const rows = await db
    .select({ c: comment, postTitle: post.title, postSlug: post.slug, postId: post.id })
    .from(comment)
    .innerJoin(post, eq(comment.postId, post.id))
    .where(and(...where))
    .orderBy(desc(comment.createdAt))
    .limit(PER)
    .offset((page - 1) * PER);
  const back = qs("/admin/comments", { status, s, paged: page > 1 ? page : "" });
  const actions = (st: string) =>
    st === "trash" || st === "spam"
      ? [["approved", "Restore & approve"], ["pending", "Unapprove"], ["delete", "Delete permanently"]]
      : [["approved", "Approve"], ["pending", "Unapprove"], ["spam", "Mark as spam"], ["trash", "Move to Trash"]];
  return (
    <>
      <PageHeading title="Comments" />
      <Notice msg={q.msg} />
      <ul className="wpa-subsubsub">
        <li><Link href="/admin/comments" className={!status ? "current" : ""}>All <span className="count">({c("pending") + c("approved")})</span></Link></li>
        <li><Link href="?status=pending" className={status === "pending" ? "current" : ""}>Pending <span className="count">({c("pending")})</span></Link></li>
        <li><Link href="?status=approved" className={status === "approved" ? "current" : ""}>Approved <span className="count">({c("approved")})</span></Link></li>
        <li><Link href="?status=spam" className={status === "spam" ? "current" : ""}>Spam <span className="count">({c("spam")})</span></Link></li>
        <li><Link href="?status=trash" className={status === "trash" ? "current" : ""}>Trash <span className="count">({c("trash")})</span></Link></li>
      </ul>
      <form method="get" className="wpa-tablenav" style={{ justifyContent: "flex-end", marginTop: -30 }}>
        {status && <input type="hidden" name="status" value={status} />}
        <input type="search" name="s" defaultValue={s} aria-label="Search comments" />
        <button className="wpa-btn">Search Comments</button>
      </form>
      <form action={moderateComments}>
        <input type="hidden" name="back" value={back} />
        <div className="wpa-tablenav">
          <select name="action" defaultValue="" aria-label="Bulk actions">
            <option value="">Bulk actions</option>
            {actions(status).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button className="wpa-btn">Apply</button>
          <span className="spacer" />
          <Pagination page={page} pages={Math.max(1, Math.ceil(total / PER))} total={total} href={(p) => qs("/admin/comments", { status, s, paged: p })} />
        </div>
        <table className="wpa-table">
          <thead><tr><td className="check"><CheckAll /></td><th style={{ width: 200 }}>Author</th><th>Comment</th><th className="wpa-col-hide">In response to</th><th className="wpa-col-hide">Submitted on</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="wpa-empty">No comments found.</td></tr>}
            {rows.map(({ c: x, postTitle, postSlug, postId }) => (
              <tr key={x.id} style={x.status === "pending" ? { background: "#fef7f1", boxShadow: "inset 4px 0 0 #d63638" } : undefined}>
                <th className="check"><input type="checkbox" name="ids" value={x.id} aria-label="Select comment" /></th>
                <td>
                  <strong>{x.authorName}</strong>
                  <div style={{ fontSize: 12, color: "#646970", wordBreak: "break-all" }}>{x.authorEmail}{x.authorUrl && <><br />{x.authorUrl}</>}{x.ip && <><br />{x.ip}</>}</div>
                </td>
                <td>
                  {x.parentId && <div style={{ fontSize: 12, color: "#646970" }}>In reply to comment #{x.parentId}</div>}
                  <div style={{ whiteSpace: "pre-wrap" }}>{x.content}</div>
                  <div className="wpa-row-actions">
                    {x.status !== "approved" && <button formAction={withAction("approved", x.id)}>Approve</button>}
                    {x.status === "approved" && <button formAction={withAction("pending", x.id)}>Unapprove</button>}
                    {x.status !== "spam" && <button formAction={withAction("spam", x.id)}>Spam</button>}
                    {x.status !== "trash" ? (
                      <span className="danger"><button formAction={withAction("trash", x.id)}>Trash</button></span>
                    ) : (
                      <span className="danger"><button formAction={withAction("delete", x.id)}>Delete Permanently</button></span>
                    )}
                  </div>
                  {x.status !== "trash" && x.status !== "spam" && (
                    <details style={{ marginTop: 6 }}>
                      <summary style={{ cursor: "pointer", color: "#2563a8" }}>Reply</summary>
                      <ReplyBox parentId={x.id} />
                    </details>
                  )}
                </td>
                <td className="wpa-col-hide"><Link href={`/admin/posts/${postId}`}>{postTitle}</Link><br /><a href={`/${postSlug}#comments`} target="_blank" style={{ fontSize: 12 }}>View Post</a></td>
                <td className="wpa-col-hide">{fmtDate(x.createdAt, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </>
  );
}

function withAction(action: string, id: number) {
  return async (fd: FormData) => {
    "use server";
    fd.delete("ids");
    fd.set("id", String(id));
    fd.set("action", action);
    await moderateComments(fd);
  };
}

function ReplyBox({ parentId }: { parentId: number }) {
  // Rendered inside the bulk form, so it posts via formAction.
  return (
    <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
      <input type="hidden" name={`parent_${parentId}`} value={parentId} />
      <textarea name={`reply_${parentId}`} rows={3} aria-label="Reply" />
      <button className="wpa-btn wpa-btn-primary" style={{ justifySelf: "start" }} formAction={replyFor.bind(null, parentId)}>Approve and Reply</button>
    </div>
  );
}

async function replyFor(parentId: number, fd: FormData) {
  "use server";
  const f = new FormData();
  f.set("parentId", String(parentId));
  f.set("content", String(fd.get(`reply_${parentId}`) ?? ""));
  await replyToComment(f);
}

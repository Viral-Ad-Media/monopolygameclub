import Link from "next/link";
import { and, count, desc, eq, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import { comment, post } from "@/db/schema";
import { Notice, ScorePill, ScoreRing, fmtDate, sp } from "@/components/admin/ui";
import { QuickDraft } from "@/components/admin/quick-draft";
import { getSettingsFresh } from "@/lib/options";
import { can } from "@/lib/roles";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const user = await requireUser();
  const q = await searchParams;
  const settings = await getSettingsFresh();
  const min = settings.seo.minScore;

  const counts = await db
    .select({ type: post.type, status: post.status, n: count() })
    .from(post)
    .groupBy(post.type, post.status);
  const n = (type: string, status: string) => counts.find((c) => c.type === type && c.status === status)?.n ?? 0;
  const [[approved], [pending]] = await Promise.all([
    db.select({ n: count() }).from(comment).where(eq(comment.status, "approved")),
    db.select({ n: count() }).from(comment).where(eq(comment.status, "pending")),
  ]);

  const recent = await db
    .select({ id: post.id, title: post.title, slug: post.slug, publishedAt: post.publishedAt, status: post.status })
    .from(post)
    .where(and(eq(post.type, "post"), eq(post.status, "published")))
    .orderBy(desc(post.publishedAt))
    .limit(6);
  const recentComments = await db
    .select({ id: comment.id, authorName: comment.authorName, content: comment.content, status: comment.status, postTitle: post.title, postId: post.id })
    .from(comment)
    .innerJoin(post, eq(comment.postId, post.id))
    .where(ne(comment.status, "trash"))
    .orderBy(desc(comment.createdAt))
    .limit(4);
  const seoRows = await db
    .select({ id: post.id, title: post.title, score: post.seoScore, kw: post.focusKeyword, status: post.status })
    .from(post)
    .where(and(eq(post.type, "post"), ne(post.status, "trash")));
  const avg = seoRows.length ? Math.round(seoRows.reduce((a, r) => a + r.score, 0) / seoRows.length) : 0;
  const below = seoRows.filter((r) => r.score < min).sort((a, b) => a.score - b.score);
  const drafts = await db
    .select({ id: post.id, title: post.title, updatedAt: post.updatedAt })
    .from(post)
    .where(and(eq(post.type, "post"), eq(post.status, "draft"), eq(post.authorId, user.id)))
    .orderBy(desc(post.updatedAt))
    .limit(3);
  void lt;

  return (
    <>
      <div className="wpa-heading"><h1>Dashboard</h1></div>
      {sp(q.denied) && <Notice kind="error" msg="Sorry, you are not allowed to access that page." />}
      <div className="wpa-welcome">
        <h2>Welcome to your dashboard, {user.name.split(" ")[0]}!</h2>
        <p style={{ margin: "8px 0 16px", opacity: 0.9 }}>Write, optimise and publish. Every blog post needs an SEO score of {min}+ before it can go live.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {can(user.role, "edit_posts") && <Link className="wpa-btn wpa-btn-lg" style={{ background: "#fff" }} href="/admin/posts/new">Write a new post</Link>}
          {can(user.role, "edit_others_posts") && <Link className="wpa-btn wpa-btn-lg" style={{ background: "transparent", color: "#fff", borderColor: "#fff" }} href="/admin/seo">Open SEO overview</Link>}
          <a className="wpa-btn wpa-btn-lg" style={{ background: "transparent", color: "#fff", borderColor: "#fff" }} href="/" target="_blank">View your site</a>
        </div>
      </div>
      <div className="wpa-dash">
        <section className="wpa-postbox">
          <h2>At a Glance</h2>
          <div className="wpa-postbox-body">
            <ul style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, listStyle: "none", padding: 0, margin: 0 }}>
              <li><Link href="/admin/posts?status=published">{n("post", "published")} Posts</Link></li>
              <li><Link href="/admin/pages">{n("page", "published")} Pages</Link></li>
              <li><Link href="/admin/posts?status=draft">{n("post", "draft")} Drafts</Link></li>
              <li><Link href="/admin/comments">{approved?.n ?? 0} Comments</Link></li>
              <li><Link href="/admin/posts?status=pending">{n("post", "pending")} Pending review</Link></li>
              <li><Link href="/admin/comments?status=pending">{pending?.n ?? 0} in moderation</Link></li>
            </ul>
          </div>
        </section>

        <section className="wpa-postbox">
          <h2>SEO Overview <Link href="/admin/seo" style={{ fontWeight: 400, fontSize: 13 }}>Details</Link></h2>
          <div className="wpa-postbox-body" style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <ScoreRing score={avg} size={84} />
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0 }}><strong>Average score</strong> across {seoRows.length} posts.</p>
              <p style={{ margin: "6px 0 0" }}>{below.length === 0 ? `All posts score ${min} or more.` : `${below.length} below ${min}:`}</p>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {below.slice(0, 4).map((r) => (
                  <li key={r.id}><Link href={`/admin/posts/${r.id}`}>{r.title}</Link> <ScorePill score={r.score} hasKeyword={!!r.kw} /></li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {can(user.role, "edit_posts") && (
          <section className="wpa-postbox">
            <h2>Quick Draft</h2>
            <div className="wpa-postbox-body">
              <QuickDraft />
              {drafts.length > 0 && (
                <>
                  <p style={{ margin: "14px 0 6px", fontWeight: 600 }}>Your Recent Drafts</p>
                  <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 4 }}>
                    {drafts.map((d) => (
                      <li key={d.id}><Link href={`/admin/posts/${d.id}`}>{d.title}</Link> <span style={{ color: "#646970" }}>{fmtDate(d.updatedAt)}</span></li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>
        )}

        <section className="wpa-postbox">
          <h2>Activity</h2>
          <div className="wpa-postbox-body">
            <p style={{ margin: "0 0 6px", fontWeight: 600 }}>Recently Published</p>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 4 }}>
              {recent.map((p) => (
                <li key={p.id} style={{ display: "flex", gap: 10 }}>
                  <span style={{ color: "#646970", minWidth: 90 }}>{fmtDate(p.publishedAt)}</span>
                  <Link href={`/admin/posts/${p.id}`}>{p.title}</Link>
                </li>
              ))}
            </ul>
            <p style={{ margin: "14px 0 6px", fontWeight: 600 }}>Recent Comments</p>
            {recentComments.length === 0 ? (
              <p style={{ margin: 0, color: "#646970" }}>No comments yet.</p>
            ) : (
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 8 }}>
                {recentComments.map((c) => (
                  <li key={c.id}>
                    From <strong>{c.authorName}</strong> on <Link href={`/admin/posts/${c.postId}`}>{c.postTitle}</Link>{" "}
                    {c.status === "pending" && <span className="wpa-status pending">Pending</span>}
                    <div style={{ color: "#50575e" }}>{c.content.slice(0, 120)}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

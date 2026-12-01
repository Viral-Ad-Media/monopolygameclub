import Link from "next/link";
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { post } from "@/db/schema";
import { Notice, PageHeading, ScorePill, ScoreRing, sp } from "@/components/admin/ui";
import { getSettingsFresh } from "@/lib/options";
import { analyzeSeo } from "@/lib/seo";
import { requireCap } from "@/lib/session";
import { rescoreAll } from "@/app/admin/settings-actions";

export const metadata = { title: "SEO Overview" };

export default async function SeoOverview({ searchParams }: PageProps<"/admin/seo">) {
  await requireCap("edit_others_posts");
  const q = await searchParams;
  const settings = await getSettingsFresh();
  const min = settings.seo.minScore;
  const rows = await db.select().from(post).where(and(eq(post.type, "post"), ne(post.status, "trash"))).orderBy(asc(post.seoScore));
  const used = rows.map((r) => (r.focusKeyword ?? "").toLowerCase());
  const results = rows.map((r) => {
    const others = used.filter((_, i) => rows[i].id !== r.id);
    return { p: r, a: analyzeSeo({ ...r, usedKeywords: others, siteHost: settings.seo.siteHost }) };
  });
  const avg = results.length ? Math.round(results.reduce((n, x) => n + x.a.score, 0) / results.length) : 0;
  const passing = results.filter((x) => x.a.score >= min).length;
  return (
    <>
      <PageHeading title="SEO Overview">
        <form action={rescoreAll}><button className="wpa-btn">Re-check all posts</button></form>
      </PageHeading>
      <Notice msg={q.msg} />
      <div className="wpa-dash" style={{ marginBottom: 20 }}>
        <div className="wpa-postbox"><div className="wpa-postbox-body" style={{ display: "flex", gap: 16, alignItems: "center" }}><ScoreRing score={avg} size={80} /><div><strong>Average SEO score</strong><br />{results.length} posts</div></div></div>
        <div className="wpa-postbox"><div className="wpa-postbox-body"><strong style={{ fontSize: 28 }}>{passing}/{results.length}</strong><br />posts score {min}+ (the publish threshold)</div></div>
        <div className="wpa-postbox"><div className="wpa-postbox-body"><strong style={{ fontSize: 28 }}>{results.filter((x) => !x.p.focusKeyword).length}</strong><br />posts without a focus keyword</div></div>
      </div>
      <p style={{ color: "#50575e" }}>
        Scores use the same checks as the editor&apos;s SEO panel: focus keyword in the title, meta description, URL, opening and subheadings, keyword density (1-2.5%), content length, internal and external links, image alt text and readability. Change the threshold in <Link href="/admin/settings/seo">Settings › SEO &amp; Publishing</Link>.
      </p>
      <table className="wpa-table">
        <thead><tr><th>Post</th><th>Score</th><th className="wpa-col-hide">Focus keyword</th><th className="wpa-col-hide">Words</th><th>Top issues</th></tr></thead>
        <tbody>
          {results.map(({ p, a }) => (
            <tr key={p.id}>
              <td className="title"><Link className="row-title" href={`/admin/posts/${p.id}`}>{p.title}</Link>{p.status !== "published" && <span className="state"> — {p.status}</span>}</td>
              <td><ScorePill score={a.score} hasKeyword={!!p.focusKeyword} /></td>
              <td className="wpa-col-hide">{p.focusKeyword || <em style={{ color: "#c62828" }}>none</em>}</td>
              <td className="wpa-col-hide">{a.wordCount}</td>
              <td style={{ fontSize: 12 }}>
                {a.tests.filter((t) => t.status !== "good").sort((x, y) => y.weight - y.earned - (x.weight - x.earned)).slice(0, 3).map((t) => <div key={t.id}>• {t.label}</div>)}
                {a.tests.every((t) => t.status === "good") && <span style={{ color: "#1e7e34" }}>All checks pass</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {sp(q.x) && null}
    </>
  );
}

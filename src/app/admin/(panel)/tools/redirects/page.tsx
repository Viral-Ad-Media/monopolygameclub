import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { redirect } from "@/db/schema";
import { deleteRedirects, saveRedirect } from "@/app/admin/settings-actions";
import { CheckAll, ConfirmButton } from "@/components/admin/check-all";
import { Notice, PageHeading, fmtDate, sp } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Redirects" };

const isError = (m?: string) => !!m && /can't|enter|same|couldn't/i.test(m);

export default async function RedirectsPage({ searchParams }: PageProps<"/admin/tools/redirects">) {
  await requireCap("import_export");
  const q = await searchParams;
  const msg = sp(q.msg);
  const editId = Number(sp(q.edit)) || 0;
  const rows = await db.select().from(redirect).orderBy(desc(redirect.createdAt));
  const editing = rows.find((r) => r.id === editId);
  return (
    <>
      <PageHeading title="Redirects" />
      <Notice msg={msg} kind={isError(msg) ? "error" : "success"} />
      <p style={{ color: "#646970", maxWidth: 760 }}>
        Send visitors (and search engines) from an old address to a new one. Use <strong>301</strong> for a permanent move so
        rankings carry over, or <strong>302</strong> for a temporary one. Redirects apply to any path except the admin and API, and start working within about 10 seconds of saving.
      </p>
      <form action={saveRedirect} key={editing?.id ?? "new"} className="wpa-postbox" style={{ maxWidth: 960 }}>
        <h2>{editing ? "Edit redirect" : "Add New Redirect"}</h2>
        <div className="wpa-postbox-body" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 140px auto", gap: 10, alignItems: "end" }}>
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <label style={{ display: "grid", gap: 4 }}><strong>Source URL</strong><input type="text" name="source" required placeholder="/old-post" defaultValue={editing?.source} /></label>
          <label style={{ display: "grid", gap: 4 }}><strong>Destination URL</strong><input type="text" name="destination" required placeholder="/new-post or https://…" defaultValue={editing?.destination} /></label>
          <label style={{ display: "grid", gap: 4 }}><strong>Type</strong>
            <select name="statusCode" defaultValue={editing?.statusCode ?? 301}>
              <option value={301}>301 Permanent</option>
              <option value={302}>302 Temporary</option>
              <option value={307}>307 Temporary</option>
              <option value={308}>308 Permanent</option>
            </select>
          </label>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="wpa-btn wpa-btn-primary">{editing ? "Update" : "Add Redirect"}</button>
            {editing && <Link href="/admin/tools/redirects" className="wpa-btn">Cancel</Link>}
          </div>
        </div>
      </form>
      <form action={deleteRedirects}>
        <div className="wpa-tablenav">
          <ConfirmButton className="wpa-btn" message="Delete the selected redirects?">Delete selected</ConfirmButton>
          <span className="spacer" /><span className="pages">{rows.length} item{rows.length === 1 ? "" : "s"}</span>
        </div>
        <table className="wpa-table">
          <thead><tr><td className="check"><CheckAll /></td><th>Source</th><th>Destination</th><th>Type</th><th>Hits</th><th>Created</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="wpa-empty">No redirects yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <th className="check"><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.source}`} /></th>
                <td className="title">
                  <Link className="row-title" href={`?edit=${r.id}`}>{r.source}</Link>
                  <div className="wpa-row-actions">
                    <Link href={`?edit=${r.id}`}>Edit</Link> | <a href={r.source} target="_blank" rel="noreferrer">Test</a>
                  </div>
                </td>
                <td style={{ wordBreak: "break-all" }}>{r.destination}</td>
                <td>{r.statusCode}</td>
                <td>{r.hits}</td>
                <td>{fmtDate(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
      <style>{`@media (max-width: 900px) { .wpa-postbox-body[style] { grid-template-columns: 1fr !important; } }`}</style>
    </>
  );
}

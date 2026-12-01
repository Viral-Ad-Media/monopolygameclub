import { runImport } from "@/app/admin/tools-actions";
import { Notice, PageHeading, sp } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";
import type { ImportReport } from "@/lib/transfer";

export const metadata = { title: "Import" };

function parseReport(raw?: string): ImportReport | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as ImportReport; } catch { return null; }
}

export default async function ImportPage({ searchParams }: PageProps<"/admin/tools/import">) {
  await requireCap("import_export");
  const q = await searchParams;
  const report = parseReport(sp(q.report));
  return (
    <>
      <PageHeading title="Import" />
      <Notice msg={sp(q.err)} kind="error" />
      {report && (
        <div className="wpa-notice success">
          <p><strong>All done.</strong> {report.created} created, {report.updated} updated, {report.skipped} skipped
            {report.products ? `, ${report.products} products` : ""}{report.redirects ? `, ${report.redirects} redirects` : ""}{report.settings ? `, ${report.settings} settings groups` : ""}.</p>
          {report.drafted > 0 && <p>{report.drafted} post(s) scored below the SEO threshold and were saved as drafts. Improve them in the editor, then publish.</p>}
          {report.notes.map((n) => <p key={n}>{n}</p>)}
        </div>
      )}
      <p style={{ color: "#646970", maxWidth: 760 }}>
        Import content from another Monopoly Game Club site (a JSON file from Tools › Export) or from WordPress
        (Tools › Export › All content, a .xml file). Posts keep their slugs, categories, tags and, for WordPress, Rank Math or Yoast
        SEO titles, descriptions and focus keywords.
      </p>
      <form action={runImport} className="wpa-postbox" style={{ maxWidth: 760 }}>
        <h2>Upload a file</h2>
        <div className="wpa-postbox-body" style={{ display: "grid", gap: 12 }}>
          <input type="file" name="file" accept=".json,.xml,application/json,text/xml,application/xml" required />
          <label><input type="checkbox" name="overwrite" /> Update posts that already exist with the same slug (otherwise they are skipped)</label>
          <label><input type="checkbox" name="asDrafts" /> Import every post as a draft</label>
          <label><input type="checkbox" name="withSettings" /> Import settings, menus and widgets (JSON exports only)</label>
          <p style={{ margin: 0, color: "#646970" }}>Maximum file size: 4 MB. Published posts below the SEO threshold are imported as drafts.</p>
          <div><button className="wpa-btn wpa-btn-primary">Upload file and import</button></div>
        </div>
      </form>
    </>
  );
}

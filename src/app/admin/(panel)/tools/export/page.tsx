import { PageHeading } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Export" };

export default async function ExportPage() {
  await requireCap("import_export");
  return (
    <>
      <PageHeading title="Export" />
      <p style={{ color: "#646970", maxWidth: 760 }}>
        Download a JSON file with your content. You can import it into another copy of the site with Tools › Import, or keep it as a backup.
        Uploaded media files are not included; their URLs are.
      </p>
      <form action="/admin/export" method="get" className="wpa-postbox" style={{ maxWidth: 760 }}>
        <h2>Choose what to export</h2>
        <div className="wpa-postbox-body" style={{ display: "grid", gap: 10 }}>
          <label><input type="checkbox" name="what" value="content" defaultChecked /> <strong>Content</strong>: posts, pages, categories and tags (with SEO fields)</label>
          <label><input type="checkbox" name="what" value="products" defaultChecked /> <strong>Affiliate products</strong></label>
          <label><input type="checkbox" name="what" value="redirects" defaultChecked /> <strong>Redirects</strong></label>
          <label><input type="checkbox" name="what" value="settings" defaultChecked /> <strong>Settings</strong>, menus and widgets</label>
          <div><button className="wpa-btn wpa-btn-primary">Download Export File</button></div>
        </div>
      </form>
    </>
  );
}

import Link from "next/link";
import { asc, count } from "drizzle-orm";
import { db } from "@/db";
import { postTag, tag } from "@/db/schema";
import { deleteTags, saveTag } from "@/app/admin/actions";
import { CheckAll, ConfirmButton } from "@/components/admin/check-all";
import { Notice, PageHeading, sp } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Tags" };

export default async function TagsPage({ searchParams }: PageProps<"/admin/tags">) {
  await requireCap("manage_categories");
  const q = await searchParams;
  const editId = Number(sp(q.edit)) || 0;
  const tags = await db.select().from(tag).orderBy(asc(tag.name));
  const counts = await db.select({ id: postTag.tagId, n: count() }).from(postTag).groupBy(postTag.tagId);
  const editing = tags.find((t) => t.id === editId);
  return (
    <>
      <PageHeading title="Tags" />
      <Notice msg={q.msg} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(240px, 1fr) minmax(0, 2fr)", gap: 24 }} className="wpa-cat-grid">
        <form action={saveTag} style={{ display: "grid", gap: 12, alignSelf: "start" }} key={editing?.id ?? "new"}>
          <h2>{editing ? `Edit Tag “${editing.name}”` : "Add New Tag"}</h2>
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <label style={{ display: "grid", gap: 4 }}><strong>Name</strong><input type="text" name="name" required defaultValue={editing?.name} /></label>
          <label style={{ display: "grid", gap: 4 }}><strong>Slug</strong><input type="text" name="slug" defaultValue={editing?.slug} /></label>
          <label style={{ display: "grid", gap: 4 }}><strong>Description</strong><textarea name="description" rows={3} defaultValue={editing?.description} /></label>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="wpa-btn wpa-btn-primary">{editing ? "Update" : "Add New Tag"}</button>
            {editing && <Link className="wpa-btn" href="/admin/tags">Cancel</Link>}
          </div>
        </form>
        <form action={deleteTags}>
          <div className="wpa-tablenav"><ConfirmButton className="wpa-btn" message="Delete the selected tags?">Delete selected</ConfirmButton></div>
          <table className="wpa-table">
            <thead><tr><td className="check"><CheckAll /></td><th>Name</th><th>Slug</th><th>Count</th></tr></thead>
            <tbody>
              {tags.length === 0 && <tr><td colSpan={4} className="wpa-empty">No tags yet. Add them here, in the editor, or with bulk edit on the Posts screen.</td></tr>}
              {tags.map((t) => (
                <tr key={t.id}>
                  <th className="check"><input type="checkbox" name="ids" value={t.id} aria-label={`Select ${t.name}`} /></th>
                  <td className="title"><Link className="row-title" href={`?edit=${t.id}`}>{t.name}</Link><div className="wpa-row-actions"><Link href={`?edit=${t.id}`}>Edit</Link></div></td>
                  <td>{t.slug}</td>
                  <td><Link href={`/admin/posts?tag=${t.slug}`}>{counts.find((c) => c.id === t.id)?.n ?? 0}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </form>
      </div>
      <style>{`@media (max-width: 900px) { .wpa-cat-grid { grid-template-columns: 1fr !important; } }`}</style>
    </>
  );
}

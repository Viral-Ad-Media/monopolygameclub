import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { category, post } from "@/db/schema";
import { CategoryForm } from "@/components/category-form";
import { Notice, PageHeading } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  await requireCap("manage_categories");
  const q = await searchParams;
  const cats = await db.select().from(category).orderBy(asc(category.sortOrder), asc(category.name));
  const counts = await db.select({ id: post.categoryId, n: count() }).from(post).where(eq(post.type, "post")).groupBy(post.categoryId);
  return (
    <>
      <PageHeading title="Categories" />
      <Notice msg={q.msg} />
      <p style={{ color: "#50575e" }}>Each category is a game section with its own page (for example /chess) and guide.</p>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 2fr)", gap: 24 }} className="wpa-cat-grid">
        <div>
          <h2 style={{ marginBottom: 10 }}>Add New Category</h2>
          <CategoryForm compact />
        </div>
        <table className="wpa-table" style={{ alignSelf: "start" }}>
          <thead><tr><th>Name</th><th className="wpa-col-hide">Description</th><th>Slug</th><th>Count</th></tr></thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.id}>
                <td className="title">
                  <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: c.color, marginRight: 6 }} />
                  <Link className="row-title" href={`/admin/categories/${c.id}`}>{c.name}</Link>
                  <div className="wpa-row-actions"><Link href={`/admin/categories/${c.id}`}>Edit</Link><a href={`/${c.slug}`} target="_blank">View</a></div>
                </td>
                <td className="wpa-col-hide">{c.description.slice(0, 90)}</td>
                <td>{c.slug}</td>
                <td><Link href={`/admin/posts?cat=${c.id}`}>{counts.find((x) => x.id === c.id)?.n ?? 0}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <style>{`@media (max-width: 900px) { .wpa-cat-grid { grid-template-columns: 1fr !important; } }`}</style>
    </>
  );
}

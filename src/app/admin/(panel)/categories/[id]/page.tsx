import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { category } from "@/db/schema";
import { deleteCategory } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/check-all";
import { CategoryForm } from "@/components/category-form";
import { PageHeading } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Edit Category" };

export default async function EditCategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  await requireCap("manage_categories");
  const { id } = await params;
  const [c] = await db.select().from(category).where(eq(category.id, Number(id) || 0));
  if (!c) notFound();
  return (
    <>
      <PageHeading title={`Edit Category: ${c.name}`}>
        <a className="wpa-btn" href={`/${c.slug}`} target="_blank">View on site ↗</a>
      </PageHeading>
      <CategoryForm category={c} />
      <form action={deleteCategory} style={{ marginTop: 30 }}>
        <input type="hidden" name="id" value={c.id} />
        <ConfirmButton className="wpa-btn-link danger" message="Delete this category? Its posts become uncategorised and its page disappears.">Delete this category</ConfirmButton>
      </form>
    </>
  );
}

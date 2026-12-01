import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProduct } from "@/db/schema";
import { ProductForm } from "@/components/admin/product-form";
import { Notice, PageHeading, sp } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Edit Product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await requireCap("manage_products");
  const { id } = await params;
  const q = await searchParams;
  const [p] = await db.select().from(affiliateProduct).where(eq(affiliateProduct.id, Number(id) || 0));
  if (!p) notFound();
  return (
    <>
      <PageHeading title="Edit Affiliate Product" action={{ href: "/admin/products/new", label: "Add New Product" }} />
      {sp(q.created) && <Notice msg={`Product saved. Add it to a post with the Affiliate Product block or [product id=${p.id}].`} />}
      <ProductForm product={p} />
    </>
  );
}

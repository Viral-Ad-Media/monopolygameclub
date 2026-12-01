import { ProductForm } from "@/components/admin/product-form";
import { PageHeading } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Add New Product" };

export default async function NewProductPage() {
  await requireCap("manage_products");
  return (
    <>
      <PageHeading title="Add New Affiliate Product" />
      <ProductForm />
    </>
  );
}

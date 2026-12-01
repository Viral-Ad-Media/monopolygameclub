"use server";

import { eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { affiliateProduct, PRODUCT_LAYOUTS } from "@/db/schema";
import { CONTENT_TAG } from "@/lib/content";
import { requireCap } from "@/lib/session";

export type ProductState = { error?: string; ok?: string; id?: number } | undefined;

const schema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, "Give the product a name").max(200),
  imageUrl: z.string().trim().max(1000).refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Image must be a /path or https:// URL"),
  imageAlt: z.string().trim().max(300).default(""),
  productUrl: z.string().trim().url("Product link must be a full URL (https://…)").max(2000),
  price: z.string().trim().max(60).default(""),
  badge: z.string().trim().max(40).default("").transform((v) => v || null),
  description: z.string().trim().max(1000).default(""),
  buttonLabel: z.string().trim().max(60).default("Check price").transform((v) => v || "Check price"),
  rating: z.string().trim().default("").transform((v) => (v === "" ? null : Math.min(5, Math.max(0, Number(v) || 0)))),
  layout: z.enum(PRODUCT_LAYOUTS),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colour must look like #d4001a"),
});

export async function saveProduct(_prev: ProductState, formData: FormData): Promise<ProductState> {
  await requireCap("manage_products", "action");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const { id, ...values } = parsed.data;
  if (id) {
    await db.update(affiliateProduct).set({ ...values, updatedAt: new Date() }).where(eq(affiliateProduct.id, id));
    updateTag(CONTENT_TAG);
    return { ok: "Product updated. Every post using it shows the new design.", id };
  }
  const [row] = await db.insert(affiliateProduct).values(values).returning({ id: affiliateProduct.id });
  updateTag(CONTENT_TAG);
  redirect(`/admin/products/${row.id}?created=1`);
}

export async function deleteProducts(formData: FormData) {
  await requireCap("manage_products", "action");
  const ids = formData.getAll("ids").map(Number).filter(Boolean);
  const one = Number(formData.get("id"));
  if (one) ids.push(one);
  if (ids.length) await db.delete(affiliateProduct).where(inArray(affiliateProduct.id, ids));
  updateTag(CONTENT_TAG);
  redirect("/admin/products?msg=Deleted.");
}

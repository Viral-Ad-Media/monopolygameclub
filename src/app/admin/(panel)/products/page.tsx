import Link from "next/link";
import { desc, ilike } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProduct, post } from "@/db/schema";
import { deleteProducts } from "@/app/admin/product-actions";
import { CheckAll, ConfirmButton } from "@/components/admin/check-all";
import { ProductPreview } from "@/components/admin/product-preview";
import { Notice, PageHeading, fmtDate, sp } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Affiliate Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireCap("manage_products");
  const q = await searchParams;
  const s = sp(q.s);
  const rows = await db.select().from(affiliateProduct).where(s ? ilike(affiliateProduct.name, `%${s}%`) : undefined).orderBy(desc(affiliateProduct.updatedAt));
  const bodies = await db.select({ id: post.id, title: post.title, body: post.body }).from(post);
  const usage = (id: number) => bodies.filter((b) => new RegExp(`\\[product\\s+id=["']?${id}["']?\\s*\\]`, "i").test(b.body));
  return (
    <>
      <PageHeading title="Affiliate Products" action={{ href: "/admin/products/new", label: "Add New Product" }} />
      <Notice msg={q.msg} />
      <p style={{ color: "#50575e", maxWidth: 760 }}>
        Create a product once, then drop it into any post with the <strong>Affiliate Product</strong> block. Edit the design here and every post using it updates. Links open in a new tab with <code>rel=&quot;sponsored nofollow&quot;</code>.
      </p>
      <form method="get" className="wpa-tablenav" style={{ justifyContent: "flex-end" }}>
        <input type="search" name="s" defaultValue={s} aria-label="Search products" />
        <button className="wpa-btn">Search Products</button>
      </form>
      <form action={deleteProducts}>
        <div className="wpa-tablenav">
          <ConfirmButton className="wpa-btn" message="Delete the selected products? Posts using them will no longer show them.">Delete selected</ConfirmButton>
        </div>
        <table className="wpa-table">
          <thead>
            <tr><td className="check"><CheckAll /></td><th>Product</th><th className="wpa-col-hide">Preview</th><th>Price</th><th className="wpa-col-hide">Used in</th><th className="wpa-col-hide">Shortcode</th><th className="wpa-col-hide">Updated</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="wpa-empty">No products yet. <Link href="/admin/products/new">Add your first product</Link>.</td></tr>}
            {rows.map((p) => {
              const used = usage(p.id);
              return (
                <tr key={p.id}>
                  <th className="check"><input type="checkbox" name="ids" value={p.id} aria-label={`Select ${p.name}`} /></th>
                  <td className="title">
                    <Link className="row-title" href={`/admin/products/${p.id}`}>{p.name}</Link>
                    <div style={{ color: "#646970", fontSize: 12, wordBreak: "break-all" }}>{p.productUrl}</div>
                    <div className="wpa-row-actions">
                      <Link href={`/admin/products/${p.id}`}>Edit design</Link>
                      <a href={p.productUrl} target="_blank" rel="noreferrer">Visit link</a>
                    </div>
                  </td>
                  <td className="wpa-col-hide" style={{ width: 320 }}><ProductPreview product={p} compact /></td>
                  <td>{p.price || "—"}</td>
                  <td className="wpa-col-hide">{used.length ? used.map((u) => <div key={u.id}><Link href={`/admin/posts/${u.id}`}>{u.title}</Link></div>) : "—"}</td>
                  <td className="wpa-col-hide"><code>[product id={p.id}]</code></td>
                  <td className="wpa-col-hide">{fmtDate(p.updatedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
    </>
  );
}

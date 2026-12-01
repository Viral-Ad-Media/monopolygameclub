import { asc, eq, and } from "drizzle-orm";
import { db } from "@/db";
import { category, post } from "@/db/schema";
import { saveMenus } from "@/app/admin/settings-actions";
import { MenuList } from "@/components/admin/menu-editor";
import { Notice, PageHeading } from "@/components/admin/ui";
import { getSettingsFresh } from "@/lib/options";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Menus" };

export default async function MenusPage({ searchParams }: PageProps<"/admin/appearance/menus">) {
  await requireCap("manage_options");
  const q = await searchParams;
  const s = await getSettingsFresh();
  const cats = await db.select({ name: category.name, slug: category.slug }).from(category).orderBy(asc(category.sortOrder));
  const pages = await db.select({ title: post.title, slug: post.slug, type: post.type }).from(post).where(and(eq(post.status, "published"))).orderBy(asc(post.type), asc(post.title));
  const suggestions = [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog" },
    { label: "Privacy policy", href: "/privacy-policy" },
    ...cats.map((c) => ({ label: c.name, href: `/${c.slug}` })),
    ...pages.map((p) => ({ label: `${p.type === "page" ? "Page" : "Post"}: ${p.title}`.slice(0, 60), href: `/${p.slug}` })),
  ];
  return (
    <>
      <PageHeading title="Menus" />
      <Notice msg={q.msg} />
      <form action={saveMenus} style={{ display: "grid", gap: 24, maxWidth: 900 }}>
        <section className="wpa-postbox">
          <h2>Header menu <span style={{ fontWeight: 400, color: "#646970" }}>Primary navigation at the top of every page</span></h2>
          <div className="wpa-postbox-body"><MenuList name="header" initial={s.menus.header} suggestions={suggestions} /></div>
        </section>
        <section className="wpa-postbox">
          <h2>Footer menu <span style={{ fontWeight: 400, color: "#646970" }}>The “Club” links column</span></h2>
          <div className="wpa-postbox-body"><MenuList name="footer" initial={s.menus.footer} suggestions={suggestions} /></div>
        </section>
        <div><button className="wpa-btn wpa-btn-primary wpa-btn-lg">Save Menus</button></div>
      </form>
    </>
  );
}

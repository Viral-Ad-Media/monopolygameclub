import { saveWidgets } from "@/app/admin/settings-actions";
import { Notice, PageHeading } from "@/components/admin/ui";
import { WidgetEditor } from "@/components/admin/widget-editor";
import { getSettingsFresh } from "@/lib/options";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Widgets" };

export default async function WidgetsPage({ searchParams }: PageProps<"/admin/appearance/widgets">) {
  await requireCap("manage_options");
  const q = await searchParams;
  const s = await getSettingsFresh();
  return (
    <>
      <PageHeading title="Widgets" />
      <Notice msg={q.msg} />
      <p style={{ color: "#646970", maxWidth: 720 }}>
        Widgets fill the footer columns next to the site description. Add, reorder or remove them, then save.
        The footer menu (Appearance › Menus) is always shown as the last column.
      </p>
      <form action={saveWidgets} style={{ maxWidth: 720 }}>
        <section className="wpa-postbox">
          <h2>Footer</h2>
          <div className="wpa-postbox-body"><WidgetEditor initial={s.widgets.footer} /></div>
        </section>
        <button className="wpa-btn wpa-btn-primary wpa-btn-lg">Save Widgets</button>
      </form>
    </>
  );
}

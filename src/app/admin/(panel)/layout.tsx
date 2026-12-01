import { count, eq } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { comment } from "@/db/schema";
import { AdminShell } from "@/components/admin/shell";
import { buildMenu, newLinks } from "@/lib/admin-menu";
import { getSettingsFresh } from "@/lib/options";
import { requireUser } from "@/lib/session";
import { signOut } from "../actions";

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [[pending], settings] = await Promise.all([
    db.select({ n: count() }).from(comment).where(eq(comment.status, "pending")),
    getSettingsFresh(),
  ]);
  return (
    <AdminShell
      menu={buildMenu(user.role, pending?.n ?? 0)}
      siteTitle={settings.general.siteTitle}
      userName={user.name}
      newLinks={newLinks(user.role)}
      signOut={signOut}
    >
      {children}
    </AdminShell>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p style={{ padding: 20 }}>Loading…</p>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { updateUser } from "@/app/admin/settings-actions";
import { UserFields } from "@/components/admin/user-form";
import { Notice, PageHeading } from "@/components/admin/ui";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: PageProps<"/admin/profile">) {
  const me = await requireUser();
  const q = await searchParams;
  const [u] = await db.select().from(user).where(eq(user.id, me.id));
  return (
    <>
      <PageHeading title="Profile" />
      <Notice msg={q.msg} />
      <form action={updateUser}>
        <input type="hidden" name="id" value={u.id} />
        <UserFields u={u} canRole={me.role === "administrator"} />
        <button className="wpa-btn wpa-btn-primary wpa-btn-lg">Update Profile</button>
      </form>
    </>
  );
}

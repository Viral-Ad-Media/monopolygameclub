import { createUser } from "@/app/admin/settings-actions";
import { UserFields } from "@/components/admin/user-form";
import { Notice, PageHeading } from "@/components/admin/ui";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Add New User" };

export default async function NewUserPage({ searchParams }: PageProps<"/admin/users/new">) {
  await requireCap("manage_users");
  const q = await searchParams;
  return (
    <>
      <PageHeading title="Add New User" />
      <Notice kind="error" msg={q.msg} />
      <p>Create a brand new user and add them to this site. Share the password with them, or create a reset link from their profile after saving.</p>
      <form action={createUser}>
        <UserFields canRole requirePassword />
        <button className="wpa-btn wpa-btn-primary wpa-btn-lg">Add New User</button>
      </form>
    </>
  );
}

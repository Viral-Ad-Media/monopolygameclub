import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { deleteUsers, makeResetLink, updateUser } from "@/app/admin/settings-actions";
import { ConfirmButton } from "@/components/admin/check-all";
import { UserFields } from "@/components/admin/user-form";
import { Notice, PageHeading, sp } from "@/components/admin/ui";
import { emailEnabled } from "@/lib/email";
import { site } from "@/lib/site";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Edit User" };

export default async function EditUserPage({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  await requireCap("manage_users");
  const { id } = await params;
  const q = await searchParams;
  const [u] = await db.select().from(user).where(eq(user.id, id));
  if (!u) notFound();
  const reset = sp(q.reset);
  const base = (process.env.BETTER_AUTH_URL ?? site.url).replace(/\/$/, "");
  return (
    <>
      <PageHeading title={`Edit User ${u.name}`} action={{ href: "/admin/users/new", label: "Add New User" }} />
      <Notice msg={q.msg} />
      {reset && (
        <div className="wpa-notice success">
          <p><strong>Password reset link (valid 24 hours, single use).</strong> Send it to {u.email}:</p>
          <p><input type="text" readOnly value={`${base}/admin/reset-password?token=${reset}`} style={{ width: "100%" }} /></p>
        </div>
      )}
      <form action={updateUser}>
        <input type="hidden" name="id" value={u.id} />
        <input type="hidden" name="fromUsers" value="1" />
        <UserFields u={u} canRole />
        <button className="wpa-btn wpa-btn-primary wpa-btn-lg">Update User</button>
      </form>
      <h2 style={{ margin: "30px 0 8px" }}>Password reset</h2>
      <form action={makeResetLink} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <input type="hidden" name="id" value={u.id} />
        <button className="wpa-btn">Generate password reset link</button>
        <span className="wpa-desc">
          {emailEnabled() ? "They can also use “Lost your password?” on the login screen to get an email." : "Email isn't set up (RESEND_API_KEY), so send this link yourself."}
        </span>
      </form>
      <form action={deleteUsers} style={{ marginTop: 30 }}>
        <input type="hidden" name="id" value={u.id} />
        <ConfirmButton className="wpa-btn-link danger" message="Delete this user? Their posts will be assigned to you.">Delete user</ConfirmButton>
      </form>
    </>
  );
}

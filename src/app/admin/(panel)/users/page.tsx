import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { post, user, ROLES } from "@/db/schema";
import { deleteUsers } from "@/app/admin/settings-actions";
import { CheckAll, ConfirmButton } from "@/components/admin/check-all";
import { Notice, PageHeading, sp } from "@/components/admin/ui";
import { ROLE_LABELS } from "@/lib/roles";
import { requireCap } from "@/lib/session";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireCap("manage_users");
  const q = await searchParams;
  const role = sp(q.role);
  const users = await db.select().from(user).where(role ? eq(user.role, role as "editor") : undefined).orderBy(asc(user.name));
  const all = await db.select({ role: user.role, n: count() }).from(user).groupBy(user.role);
  const posts = await db.select({ id: post.authorId, n: count() }).from(post).where(eq(post.type, "post")).groupBy(post.authorId);
  return (
    <>
      <PageHeading title="Users" action={{ href: "/admin/users/new", label: "Add New User" }} />
      <Notice msg={q.msg} />
      <ul className="wpa-subsubsub">
        <li><Link href="/admin/users" className={!role ? "current" : ""}>All <span className="count">({all.reduce((a, r) => a + r.n, 0)})</span></Link></li>
        {ROLES.filter((r) => all.find((x) => x.role === r)).map((r) => (
          <li key={r}><Link href={`?role=${r}`} className={role === r ? "current" : ""}>{ROLE_LABELS[r]} <span className="count">({all.find((x) => x.role === r)?.n})</span></Link></li>
        ))}
      </ul>
      <form action={deleteUsers}>
        <div className="wpa-tablenav"><ConfirmButton className="wpa-btn" message="Delete the selected users? Their posts will be assigned to you.">Delete selected</ConfirmButton></div>
        <table className="wpa-table">
          <thead><tr><td className="check"><CheckAll /></td><th>Name</th><th>Email</th><th>Role</th><th>Posts</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <th className="check">{u.id !== me.id && <input type="checkbox" name="ids" value={u.id} aria-label={`Select ${u.name}`} />}</th>
                <td className="title">
                  <span style={{ display: "inline-grid", placeItems: "center", width: 32, height: 32, borderRadius: "50%", background: "#2563a8", color: "#fff", fontWeight: 700, marginRight: 8, verticalAlign: "middle" }}>{u.name.slice(0, 1).toUpperCase()}</span>
                  <Link className="row-title" href={u.id === me.id ? "/admin/profile" : `/admin/users/${u.id}`}>{u.name}</Link>
                  {u.id === me.id && <span className="state"> — You</span>}
                  <div className="wpa-row-actions"><Link href={u.id === me.id ? "/admin/profile" : `/admin/users/${u.id}`}>Edit</Link></div>
                </td>
                <td><a href={`mailto:${u.email}`}>{u.email}</a></td>
                <td>{ROLE_LABELS[u.role]}</td>
                <td><Link href={`/admin/posts`}>{posts.find((p) => p.id === u.id)?.n ?? 0}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </>
  );
}

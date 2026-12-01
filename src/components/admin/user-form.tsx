import { ROLES, type User } from "@/db/schema";
import { ROLE_LABELS } from "@/lib/roles";

/** Shared fields for Add User, Edit User and Profile. */
export function UserFields({ u, canRole, requirePassword }: { u?: Pick<User, "name" | "email" | "role" | "bio">; canRole: boolean; requirePassword?: boolean }) {
  return (
    <table className="wpa-form-table">
      <tbody>
        <tr><th><label htmlFor="name">Name (required)</label></th><td><input id="name" type="text" name="name" required defaultValue={u?.name} className="regular" /></td></tr>
        <tr><th><label htmlFor="email">Email (required)</label></th><td><input id="email" type="email" name="email" required defaultValue={u?.email} className="regular" /></td></tr>
        <tr>
          <th><label htmlFor="role">Role</label></th>
          <td>
            {canRole ? (
              <select id="role" name="role" defaultValue={u?.role ?? "author"}>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            ) : (
              <>{ROLE_LABELS[u?.role ?? "subscriber"]}<input type="hidden" name="role" value={u?.role} /></>
            )}
            <p className="wpa-desc">Administrator: everything. Editor: all posts, pages, products, comments. Author: writes and publishes their own posts. Contributor: writes posts but can&apos;t publish. Subscriber: profile only.</p>
          </td>
        </tr>
        <tr><th><label htmlFor="bio">Biographical Info</label></th><td><textarea id="bio" name="bio" rows={4} defaultValue={u?.bio} className="large" /></td></tr>
        <tr>
          <th><label htmlFor="password">{requirePassword ? "Password (required)" : "New Password"}</label></th>
          <td>
            <input id="password" type="password" name="password" autoComplete="new-password" minLength={10} required={requirePassword} className="regular" />
            <p className="wpa-desc">{requirePassword ? "At least 10 characters." : "Leave empty to keep the current password. At least 10 characters."}</p>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

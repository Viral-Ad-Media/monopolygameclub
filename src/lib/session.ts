import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user as userTable, type Role } from "@/db/schema";
import { auth } from "./auth";
import { can, type Capability } from "./roles";

export type CurrentUser = { id: string; name: string; email: string; role: Role; image: string | null };

/** Returns the signed-in user (with role) or redirects to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/admin/login");
  const [u] = await db
    .select({ id: userTable.id, name: userTable.name, email: userTable.email, role: userTable.role, image: userTable.image })
    .from(userTable)
    .where(eq(userTable.id, session.user.id));
  if (!u) redirect("/admin/login");
  return u;
}

/** Like requireUser, but also checks a capability. Pages redirect to the dashboard; actions throw. */
export async function requireCap(cap: Capability, mode: "page" | "action" = "page") {
  const u = await requireUser();
  if (!can(u.role, cap)) {
    if (mode === "page") redirect("/admin?denied=1");
    throw new Error("Sorry, you are not allowed to do that.");
  }
  return u;
}

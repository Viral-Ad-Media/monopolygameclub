import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { countHit, findRedirect } from "@/lib/redirects";

const PUBLIC_ADMIN = ["/admin/login", "/admin/lost-password", "/admin/reset-password"];

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/admin")) {
    // Cheap cookie check so signed-out visitors never reach admin pages.
    // Every admin page and action still verifies the session on the server.
    if (PUBLIC_ADMIN.includes(path)) return NextResponse.next();
    if (!getSessionCookie(request)) return NextResponse.redirect(new URL("/admin/login", request.url));
    return NextResponse.next();
  }
  // Redirect manager (Tools › Redirects).
  const r = await findRedirect(path);
  if (r) {
    countHit(r.id);
    return NextResponse.redirect(new URL(r.destination, request.url), r.statusCode);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|api/|media/|images/|favicon.ico|sitemap.xml|robots.txt).*)"],
};

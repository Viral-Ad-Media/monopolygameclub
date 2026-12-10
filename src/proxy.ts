import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const PUBLIC_ADMIN = ["/admin/login", "/admin/lost-password", "/admin/reset-password"];

/**
 * Signed-out visitors to /admin go to the sign-in page.
 *
 * This only runs for /admin. It used to run for every page to look up redirect manager
 * rules, which started a function on each page view, cached or not. Those rules are now
 * applied while the page renders (src/lib/redirect-rules.ts).
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (PUBLIC_ADMIN.includes(path)) return NextResponse.next();
  if (!getSessionCookie(request)) return NextResponse.redirect(new URL("/admin/login", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};

import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Everything except the login page and auth endpoints needs a session.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const signedIn = !!(await verifySession(req.cookies.get(SESSION_COOKIE)?.value));
  if (signedIn) {
    if (pathname === "/login") return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }
  if (pathname === "/login" || pathname.startsWith("/api/auth/")) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};

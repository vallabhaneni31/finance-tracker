import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}

// Used when a session was signed out from another device: clear the stale cookie, then show the sign-in page.
export async function GET(req: Request) {
  const res = NextResponse.redirect(new URL("/login?signedout=1", req.url));
  clearSessionCookie(res);
  return res;
}

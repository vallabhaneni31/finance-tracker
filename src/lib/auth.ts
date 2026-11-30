import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession } from "./session";

/** The signed-in user's id, or null. */
export async function currentUserId(): Promise<ObjectId | null> {
  const store = await cookies();
  const sub = await verifySession(store.get(SESSION_COOKIE)?.value);
  return sub && ObjectId.isValid(sub) ? new ObjectId(sub) : null;
}

export async function setSessionCookie(res: NextResponse, userId: string) {
  res.cookies.set(SESSION_COOKIE, await signSession(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export const unauthorized = () => NextResponse.json({ error: "Not signed in" }, { status: 401 });
export const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { SESSION_COOKIE, SESSION_DAYS, readSession, signSession } from "./session";
import { users } from "./db";

/** The signed-in user's id, or null. A session from before "sign out other devices" or a password change is rejected. */
export async function currentUserId(): Promise<ObjectId | null> {
  const store = await cookies();
  const s = await readSession(store.get(SESSION_COOKIE)?.value);
  if (!s || !ObjectId.isValid(s.sub)) return null;
  const _id = new ObjectId(s.sub);
  const u = await (await users()).findOne({ _id }, { projection: { sv: 1 } });
  return u && (u.sv ?? 0) === s.sv ? _id : null;
}

export async function setSessionCookie(res: NextResponse, userId: string, sv = 0) {
  res.cookies.set(SESSION_COOKIE, await signSession(userId, sv), {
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

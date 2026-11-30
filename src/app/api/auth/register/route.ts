import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ObjectId, MongoServerError } from "mongodb";
import { users } from "@/lib/db";
import { credentials } from "@/lib/schemas";
import { bad, setSessionCookie } from "@/lib/auth";

// Tolerant of how the value gets typed into Vercel: "false", "False", " false", "\"false\"", "0", "no", "off".
function signupsOpen() {
  const v = (process.env.ALLOW_SIGNUP ?? "true").trim().replace(/^["']|["']$/g, "").toLowerCase();
  return !["false", "0", "no", "off"].includes(v);
}

export async function POST(req: Request) {
  if (!signupsOpen()) return bad("Sign-ups are closed", 403);
  const parsed = credentials.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid details");
  const { email, password } = parsed.data;
  const _id = new ObjectId();
  try {
    await (await users()).insertOne({ _id, email, passwordHash: await bcrypt.hash(password, 12), settings: { efStart: 0, theme: "system" }, createdAt: new Date() });
  } catch (e) {
    if (e instanceof MongoServerError && e.code === 11000) return bad("An account with this email already exists", 409);
    throw e;
  }
  const res = NextResponse.json({ ok: true });
  await setSessionCookie(res, _id.toHexString());
  return res;
}

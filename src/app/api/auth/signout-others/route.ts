import { NextResponse } from "next/server";
import { users } from "@/lib/db";
import { currentUserId, setSessionCookie, unauthorized } from "@/lib/auth";

// Bumps the session version so every other device's cookie stops working; this device gets a fresh one.
export async function POST() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const u = await (await users()).findOneAndUpdate({ _id: userId }, { $inc: { sv: 1 } }, { returnDocument: "after" });
  if (!u) return unauthorized();
  const res = NextResponse.json({ ok: true });
  await setSessionCookie(res, userId.toHexString(), u.sv ?? 1);
  return res;
}

import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { users } from "@/lib/db";
import { bad, currentUserId, setSessionCookie, unauthorized } from "@/lib/auth";
import { allowed, failed, succeeded } from "@/lib/ratelimit";

const body = z.object({ current: z.string().min(1).max(200), next: z.string().min(8, "Use at least 8 characters").max(200) });

// Changes the password and signs out every other device; this one stays signed in.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid password");
  const key = ["pw:" + userId.toHexString()];
  const wait = await allowed(key);
  if (wait) return bad(`Too many attempts. Try again in ${wait} minutes.`, 429);
  const col = await users();
  const u = await col.findOne({ _id: userId });
  if (!u || !(await bcrypt.compare(parsed.data.current, u.passwordHash))) { await failed(key); return bad("Current password is wrong", 403); }
  await succeeded(key);
  const sv = (u.sv ?? 0) + 1;
  await col.updateOne({ _id: userId }, { $set: { passwordHash: await bcrypt.hash(parsed.data.next, 12), sv } });
  const res = NextResponse.json({ ok: true });
  await setSessionCookie(res, userId.toHexString(), sv);
  return res;
}

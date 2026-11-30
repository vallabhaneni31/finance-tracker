import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { users } from "@/lib/db";
import { hashCode, newCodes } from "@/lib/recovery";
import { bad, currentUserId, unauthorized } from "@/lib/auth";
import { allowed, failed, succeeded } from "@/lib/ratelimit";

// Creates a fresh set of recovery codes (old ones stop working). Needs the password, shows the codes once.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const p = z.object({ password: z.string().min(1).max(200) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("Enter your password");
  const key = ["pw:" + userId.toHexString()];
  const wait = await allowed(key);
  if (wait) return bad(`Too many attempts. Try again in ${wait} minutes.`, 429);
  const col = await users();
  const u = await col.findOne({ _id: userId });
  if (!u || !(await bcrypt.compare(p.data.password, u.passwordHash))) { await failed(key); return bad("Password is wrong", 403); }
  await succeeded(key);
  const codes = newCodes();
  await col.updateOne({ _id: userId }, { $set: { recovery: codes.map((c) => ({ hash: hashCode(c), used: false })) } });
  return NextResponse.json({ codes });
}

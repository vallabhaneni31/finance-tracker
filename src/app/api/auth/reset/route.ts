import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { users } from "@/lib/db";
import { hashCode } from "@/lib/recovery";
import { bad, setSessionCookie } from "@/lib/auth";
import { allowed, clientIp, failed, succeeded } from "@/lib/ratelimit";

const body = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  code: z.string().trim().min(4).max(20),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

// Forgot password: a one-time recovery code replaces the email link. Each code works once.
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Check the details");
  const { email, code, password } = parsed.data;
  const keys = ["reset:" + email, "ip:" + clientIp(req)];
  const wait = await allowed(keys);
  if (wait) return bad(`Too many attempts. Try again in ${wait} minutes.`, 429);
  const col = await users();
  const u = await col.findOne({ email });
  const h = hashCode(code);
  const idx = u?.recovery?.findIndex((r) => r.hash === h && !r.used) ?? -1;
  if (!u || idx < 0) { await failed(keys); return bad("That email and recovery code don't match", 403); }
  await succeeded(["reset:" + email, "login:" + email]);
  const sv = (u.sv ?? 0) + 1;
  // Mark the code used only if it is still unused, so a code can't be spent twice in parallel.
  const r = await col.updateOne({ _id: u._id, [`recovery.${idx}.used`]: false }, { $set: { [`recovery.${idx}.used`]: true, passwordHash: await bcrypt.hash(password, 12), sv } });
  if (!r.modifiedCount) return bad("That code was just used. Try another one.", 409);
  const res = NextResponse.json({ ok: true });
  await setSessionCookie(res, u._id.toHexString(), sv);
  return res;
}

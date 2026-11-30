import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { users } from "@/lib/db";
import { credentials } from "@/lib/schemas";
import { bad, setSessionCookie } from "@/lib/auth";
import { allowed, failed, succeeded, clientIp } from "@/lib/ratelimit";

// Compared against when the email is unknown, so timing doesn't reveal which emails exist.
const DUMMY_HASH = "$2a$12$CwTycUXWue0Thq9StjUM0uJ8.Y0HuZx4Q6Yp6yS6V1D9hK5z3w8eW";

export async function POST(req: Request) {
  const parsed = credentials.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Wrong email or password", 401);
  const { email, password } = parsed.data;
  const keys = ["login:" + email, "ip:" + clientIp(req)];
  const wait = await allowed(keys);
  if (wait) return bad(`Too many attempts. Try again in ${wait} minutes.`, 429);
  const user = await (await users()).findOne({ email });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) { await failed(keys); return bad("Wrong email or password", 401); }
  await succeeded(["login:" + email]);
  const res = NextResponse.json({ ok: true });
  await setSessionCookie(res, user._id.toHexString(), user.sv ?? 0);
  return res;
}

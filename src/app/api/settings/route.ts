import { NextResponse } from "next/server";
import { users } from "@/lib/db";
import { settingsInput } from "@/lib/schemas";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const u = await (await users()).findOne({ _id: userId }, { projection: { email: 1, settings: 1 } });
  if (!u) return unauthorized();
  return NextResponse.json({ email: u.email, settings: { efStart: u.settings?.efStart ?? 0 } });
}

export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = settingsInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Invalid settings");
  await (await users()).updateOne({ _id: userId }, { $set: { settings: parsed.data } });
  return NextResponse.json({ settings: parsed.data });
}

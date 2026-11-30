import { NextResponse } from "next/server";
import { users } from "@/lib/db";
import { settingsInput } from "@/lib/schemas";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const u = await (await users()).findOne({ _id: userId }, { projection: { email: 1, settings: 1, recovery: 1 } });
  if (!u) return unauthorized();
  return NextResponse.json({ email: u.email, recoveryLeft: u.recovery ? u.recovery.filter((r) => !r.used).length : null, settings: { efStart: u.settings?.efStart ?? 0, theme: u.settings?.theme ?? "system", cats: u.settings?.cats ?? {} } });
}

export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = settingsInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Invalid settings");
  // Merge: each field saves on its own.
  const { cats, ...rest } = parsed.data;
  const set: Record<string, unknown> = Object.fromEntries(Object.entries(rest).map(([k, v]) => [`settings.${k}`, v]));
  for (const [k, v] of Object.entries(cats || {})) set[`settings.cats.${k}`] = [...new Set(v)];
  const u = await (await users()).findOneAndUpdate({ _id: userId }, { $set: set }, { returnDocument: "after" });
  if (!u) return unauthorized();
  return NextResponse.json({ settings: { efStart: u.settings?.efStart ?? 0, theme: u.settings?.theme ?? "system", cats: u.settings?.cats ?? {} } });
}

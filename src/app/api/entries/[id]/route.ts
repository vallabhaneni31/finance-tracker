import { NextResponse } from "next/server";
import { entries, oid, rememberCategory, resolveAccount, toEntry } from "@/lib/db";
import { entryInput } from "@/lib/schemas";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const parsed = entryInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid entry");
  const accountId = await resolveAccount(userId, parsed.data.accountId);
  if (!accountId) return bad("Unknown account");
  await rememberCategory(userId, parsed.data.kind, parsed.data.cat);
  const doc = await (await entries()).findOneAndUpdate({ _id, userId }, { $set: { ...parsed.data, accountId, sample: false } }, { returnDocument: "after" });
  if (!doc) return bad("Not found", 404);
  return NextResponse.json({ entry: toEntry(doc) });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const r = await (await entries()).deleteOne({ _id, userId });
  if (!r.deletedCount) return bad("Not found", 404);
  return NextResponse.json({ ok: true });
}

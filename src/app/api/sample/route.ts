import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ensureAccounts, entries } from "@/lib/db";
import { sampleEntries } from "@/lib/sample";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

// POST loads example data (only into an empty account); DELETE removes it.
export async function POST() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const col = await entries();
  if (await col.countDocuments({ userId }, { limit: 1 })) return bad("Sample data can only be loaded into an empty account", 409);
  const now = Date.now(), accountId = await ensureAccounts(userId);
  await col.insertMany(sampleEntries().map((e, i) => ({ _id: new ObjectId(), userId, ...e, accountId, sample: true, createdAt: new Date(now + i) })));
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const r = await (await entries()).deleteMany({ userId, sample: true });
  return NextResponse.json({ deleted: r.deletedCount });
}

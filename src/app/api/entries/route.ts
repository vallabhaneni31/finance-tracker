import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ensureAccounts, entries, rememberCategory, resolveAccount, toEntry } from "@/lib/db";
import { entryInput } from "@/lib/schemas";
import { bad, currentUserId, unauthorized } from "@/lib/auth";
import { postDueRecurring } from "@/lib/post-recurring";

export const dynamic = "force-dynamic";

// GET /api/entries -> posts any recurring entries that came due, then returns all entries, newest first.
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  await ensureAccounts(userId);
  await postDueRecurring(userId);
  const docs = await (await entries()).find({ userId }).sort({ date: -1, createdAt: -1 }).limit(20000).toArray();
  return NextResponse.json({ entries: docs.map(toEntry) });
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = entryInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid entry");
  const accountId = await resolveAccount(userId, parsed.data.accountId);
  if (!accountId) return bad("Unknown account");
  await rememberCategory(userId, parsed.data.kind, parsed.data.cat);
  const doc = { _id: new ObjectId(), userId, ...parsed.data, accountId, sample: false, createdAt: new Date() };
  await (await entries()).insertOne(doc);
  return NextResponse.json({ entry: toEntry(doc) }, { status: 201 });
}

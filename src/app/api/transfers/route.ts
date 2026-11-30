import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ownAccount, toTransfer, transfers } from "@/lib/db";
import { transferInput } from "@/lib/schemas";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const docs = await (await transfers()).find({ userId }).sort({ date: -1, createdAt: -1 }).limit(5000).toArray();
  return NextResponse.json({ transfers: docs.map(toTransfer) });
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = transferInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid transfer");
  const [from, to] = await Promise.all([ownAccount(userId, parsed.data.from), ownAccount(userId, parsed.data.to)]);
  if (!from || !to) return bad("Unknown account");
  const doc = { _id: new ObjectId(), userId, ...parsed.data, from: from._id, to: to._id, createdAt: new Date() };
  await (await transfers()).insertOne(doc);
  return NextResponse.json({ transfer: toTransfer(doc) }, { status: 201 });
}

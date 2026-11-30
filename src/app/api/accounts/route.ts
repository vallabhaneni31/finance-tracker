import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { accounts, ensureAccounts, toAccount } from "@/lib/db";
import { accountInput } from "@/lib/schemas";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  await ensureAccounts(userId);
  const docs = await (await accounts()).find({ userId }).sort({ createdAt: 1 }).limit(200).toArray();
  return NextResponse.json({ accounts: docs.map(toAccount) });
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = accountInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid account");
  const doc = { _id: new ObjectId(), userId, ...parsed.data, createdAt: new Date() };
  await (await accounts()).insertOne(doc);
  return NextResponse.json({ account: toAccount(doc) }, { status: 201 });
}

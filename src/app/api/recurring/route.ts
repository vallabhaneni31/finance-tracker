import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { recurring, rememberCategory, resolveAccount, toRule } from "@/lib/db";
import { ruleInput } from "@/lib/schemas";
import { postDueRecurring } from "@/lib/post-recurring";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const docs = await (await recurring()).find({ userId }).sort({ createdAt: 1 }).limit(500).toArray();
  return NextResponse.json({ rules: docs.map(toRule) });
}

// Creates a rule and immediately posts anything already due (e.g. a start month in the past).
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = ruleInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid recurring entry");
  const accountId = await resolveAccount(userId, parsed.data.accountId);
  if (!accountId) return bad("Unknown account");
  await rememberCategory(userId, parsed.data.kind, parsed.data.cat);
  const doc = { _id: new ObjectId(), userId, ...parsed.data, accountId, lastPosted: "", createdAt: new Date() };
  await (await recurring()).insertOne(doc);
  const posted = await postDueRecurring(userId, doc);
  const fresh = await (await recurring()).findOne({ _id: doc._id });
  return NextResponse.json({ rule: toRule(fresh || doc), posted }, { status: 201 });
}

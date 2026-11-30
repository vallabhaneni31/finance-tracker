import { NextResponse } from "next/server";
import { oid, recurring, rememberCategory, resolveAccount, toRule } from "@/lib/db";
import { ruleInput } from "@/lib/schemas";
import { postDueRecurring } from "@/lib/post-recurring";
import { shiftMonth } from "@/lib/finance";
import { todayIST } from "@/lib/recurring";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

// Edits apply to future months; entries already posted stay as they are.
export async function PUT(req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const parsed = ruleInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid recurring entry");
  const col = await recurring();
  const before = await col.findOne({ _id, userId });
  if (!before) return bad("Not found", 404);
  // Resuming skips the paused months: only this month onward can post.
  const lastMonth = shiftMonth(todayIST().slice(0, 7), -1);
  const skip = !before.active && parsed.data.active && before.lastPosted < lastMonth ? { lastPosted: lastMonth } : {};
  const accountId = await resolveAccount(userId, parsed.data.accountId);
  if (!accountId) return bad("Unknown account");
  await rememberCategory(userId, parsed.data.kind, parsed.data.cat);
  const doc = await col.findOneAndUpdate({ _id, userId }, { $set: { ...parsed.data, accountId, ...skip } }, { returnDocument: "after" });
  if (!doc) return bad("Not found", 404);
  const posted = await postDueRecurring(userId, doc);
  const fresh = await col.findOne({ _id });
  return NextResponse.json({ rule: toRule(fresh || doc), posted });
}

// Stops the rule. Entries it already posted are kept as normal entries.
export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const r = await (await recurring()).deleteOne({ _id, userId });
  if (!r.deletedCount) return bad("Not found", 404);
  return NextResponse.json({ ok: true });
}

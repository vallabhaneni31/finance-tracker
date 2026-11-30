import { NextResponse } from "next/server";
import { accounts, entries, oid, recurring, toAccount, transfers } from "@/lib/db";
import { accountInput } from "@/lib/schemas";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const parsed = accountInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid account");
  if (parsed.data.archived && !(await (await accounts()).countDocuments({ userId, archived: false, _id: { $ne: _id } }, { limit: 1 }))) {
    return bad("Keep at least one active account");
  }
  const doc = await (await accounts()).findOneAndUpdate({ _id, userId }, { $set: parsed.data }, { returnDocument: "after" });
  if (!doc) return bad("Not found", 404);
  return NextResponse.json({ account: toAccount(doc) });
}

// Only an account with nothing in it can be deleted; otherwise archive it so history stays intact.
export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const [e, r, t, others] = await Promise.all([
    (await entries()).countDocuments({ userId, accountId: _id }, { limit: 1 }),
    (await recurring()).countDocuments({ userId, accountId: _id }, { limit: 1 }),
    (await transfers()).countDocuments({ userId, $or: [{ from: _id }, { to: _id }] }, { limit: 1 }),
    (await accounts()).countDocuments({ userId, _id: { $ne: _id } }, { limit: 1 }),
  ]);
  if (e || r || t) return bad("This account has entries. Archive it instead to keep your history.", 409);
  if (!others) return bad("Keep at least one account", 409);
  const res = await (await accounts()).deleteOne({ _id, userId });
  if (!res.deletedCount) return bad("Not found", 404);
  return NextResponse.json({ ok: true });
}

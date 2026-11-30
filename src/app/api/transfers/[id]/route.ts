import { NextResponse } from "next/server";
import { oid, transfers } from "@/lib/db";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const r = await (await transfers()).deleteOne({ _id, userId });
  if (!r.deletedCount) return bad("Not found", 404);
  return NextResponse.json({ ok: true });
}

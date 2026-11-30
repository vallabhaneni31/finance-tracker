import { NextResponse } from "next/server";
import { z } from "zod";
import { holdings, oid } from "@/lib/db";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };
const edit = z.object({ qty: z.number().positive().max(1e9), avg: z.number().min(0).max(1e9) });

export async function PUT(req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const parsed = edit.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Invalid quantity or price");
  const r = await (await holdings()).updateOne({ _id, userId }, { $set: parsed.data });
  if (!r.matchedCount) return bad("Not found", 404);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const _id = oid((await params).id);
  if (!_id) return bad("Not found", 404);
  const r = await (await holdings()).deleteOne({ _id, userId });
  if (!r.deletedCount) return bad("Not found", 404);
  return NextResponse.json({ ok: true });
}

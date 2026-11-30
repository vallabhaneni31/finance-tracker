import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { holdings } from "@/lib/db";
import { holdingInput } from "@/lib/schemas";
import { withPrices } from "@/lib/prices";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const docs = await (await holdings()).find({ userId }).sort({ createdAt: 1 }).limit(500).toArray();
  return NextResponse.json({ holdings: await withPrices(docs) });
}

// Adds a holding; if you already hold it, the quantities merge and the average cost is re-weighted.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = holdingInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid holding");
  const v = parsed.data, col = await holdings();
  const same = await col.findOne({ userId, type: v.type, code: v.code });
  if (same) {
    const qty = same.qty + v.qty, avg = qty ? (same.qty * same.avg + v.qty * v.avg) / qty : 0;
    await col.updateOne({ _id: same._id }, { $set: { qty, avg } });
  } else {
    await col.insertOne({ _id: new ObjectId(), userId, ...v, createdAt: new Date() });
  }
  return GET();
}

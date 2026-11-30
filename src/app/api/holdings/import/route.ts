import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { holdings, type HoldingDoc } from "@/lib/db";
import { holdingImport } from "@/lib/schemas";
import { bestFund, searchStocks } from "@/lib/prices";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

export const maxDuration = 60;

/**
 * Imports rows read from a holdings statement. Each row is matched to a live price source
 * (stocks by ISIN, symbol or name; funds by scheme name). Rows that cannot be matched are reported back.
 */
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = holdingImport.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Nothing to import");
  const { rows, replace } = parsed.data;
  const docs: HoldingDoc[] = [], missed: string[] = [];
  for (let i = 0; i < rows.length; i += 6) {
    await Promise.all(rows.slice(i, i + 6).map(async (r) => {
      try {
        let m = null;
        if (r.type === "mf") m = await bestFund(r.name);
        else {
          for (const q of [r.isin, r.symbol, r.name].filter(Boolean)) { m = (await searchStocks(q))[0]; if (m) break; }
        }
        if (!m) { missed.push(r.name); return; }
        docs.push({ _id: new ObjectId(), userId, type: r.type, code: m.code, name: r.type === "mf" ? m.name : r.name || m.name, isin: r.isin, qty: r.qty, avg: r.avg, createdAt: new Date() });
      } catch { missed.push(r.name); }
    }));
  }
  const col = await holdings();
  if (replace) await col.deleteMany({ userId, type: { $in: [...new Set(rows.map((r) => r.type))] } });
  for (const d of docs) {
    // Re-importing the same statement updates quantities instead of duplicating.
    await col.updateOne({ userId, type: d.type, code: d.code }, { $set: { qty: d.qty, avg: d.avg, name: d.name, isin: d.isin }, $setOnInsert: { _id: d._id, userId, type: d.type, code: d.code, createdAt: d.createdAt } }, { upsert: true });
  }
  return NextResponse.json({ imported: docs.length, missed });
}

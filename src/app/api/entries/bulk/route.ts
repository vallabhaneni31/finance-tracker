import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { entries, ownAccount, rememberCategory, type EntryDoc } from "@/lib/db";
import { KINDS } from "@/lib/constants";
import { bad, currentUserId, unauthorized } from "@/lib/auth";

const row = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(KINDS),
  amt: z.number().positive().max(1e10),
  cat: z.string().trim().min(1).max(40),
  note: z.string().max(120).default(""),
  ref: z.string().min(1).max(40),
});
const body = z.object({ accountId: z.string().regex(/^[a-f0-9]{24}$/i, "Pick an account"), rows: z.array(row).min(1).max(2000, "Import up to 2,000 rows at a time") });

// POST /api/entries/bulk -> imports reviewed statement rows into one account. Rows imported before (same ref) are skipped.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || "Invalid rows");
  const acct = await ownAccount(userId, parsed.data.accountId);
  if (!acct) return bad("Unknown account");
  const col = await entries();
  const refs = parsed.data.rows.map((r) => r.ref);
  const done = new Set((await col.find({ userId, importRef: { $in: refs } }, { projection: { importRef: 1 } }).toArray()).map((d) => d.importRef));
  const fresh = parsed.data.rows.filter((r) => !done.has(r.ref));
  const now = new Date();
  const docs: EntryDoc[] = fresh.map((r) => ({
    _id: new ObjectId(), userId, kind: r.kind, amt: r.amt, date: r.date, cat: r.cat, note: r.note.trim(), client: "",
    sample: false, createdAt: now, accountId: acct._id, importRef: r.ref,
  }));
  if (docs.length) await col.insertMany(docs, { ordered: false });
  const cats = new Map(fresh.map((r) => [`${r.kind}|${r.cat}`, r]));
  for (const r of cats.values()) await rememberCategory(userId, r.kind, r.cat);
  return NextResponse.json({ imported: docs.length, skipped: parsed.data.rows.length - docs.length });
}

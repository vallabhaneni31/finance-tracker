// Simple lockout: after 5 failures within 15 minutes a key is locked for 15 minutes.
// IP keys get a wider allowance so one shared network isn't locked out by one person.
import { db } from "./db";

type Doc = { _id: string; count: number; first: Date; lockedUntil?: Date };
const WINDOW = 15 * 60 * 1000;
const limit = (k: string) => (k.startsWith("ip:") ? 30 : 5);
const col = async () => (await db()).collection<Doc>("attempts");

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

/** 0 if allowed, otherwise minutes left on the lock. */
export async function allowed(keys: string[]): Promise<number> {
  const docs = await (await col()).find({ _id: { $in: keys } }).toArray();
  const until = Math.max(0, ...docs.map((d) => d.lockedUntil?.getTime() ?? 0));
  return until > Date.now() ? Math.ceil((until - Date.now()) / 60000) : 0;
}

export async function failed(keys: string[]) {
  const c = await col(), now = new Date();
  for (const k of keys) {
    const d = await c.findOne({ _id: k });
    const fresh = !d || now.getTime() - d.first.getTime() > WINDOW;
    const count = fresh ? 1 : d!.count + 1;
    await c.updateOne({ _id: k }, { $set: { count, first: fresh ? now : d!.first, ...(count >= limit(k) ? { lockedUntil: new Date(now.getTime() + WINDOW) } : {}) } }, { upsert: true });
  }
}

export async function succeeded(keys: string[]) {
  await (await col()).deleteMany({ _id: { $in: keys } });
}

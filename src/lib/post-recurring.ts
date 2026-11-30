import { MongoBulkWriteError, ObjectId } from "mongodb";
import { entries, recurring, type RecurringDoc } from "./db";
import { dueOccurrences, todayIST } from "./recurring";

/**
 * Posts every recurring entry that has come due for this user. Runs whenever the
 * app loads entries, so no cron job is needed: dates are exact either way.
 * Safe to run concurrently thanks to the unique (recurringId, period) index.
 */
export async function postDueRecurring(userId: ObjectId, onlyRule?: RecurringDoc): Promise<number> {
  const today = todayIST();
  const rules = onlyRule ? [onlyRule] : await (await recurring()).find({ userId, active: true }).toArray();
  const col = await entries();
  let posted = 0;
  for (const r of rules) {
    if (!r.active) continue;
    const due = dueOccurrences(r, today);
    if (!due.length) continue;
    const now = Date.now();
    const docs = due.map((o, i) => ({
      _id: new ObjectId(), userId, kind: r.kind, amt: r.amt, date: o.date, cat: r.cat, note: r.note, client: r.client, ...(r.accountId ? { accountId: r.accountId } : {}),
      sample: false, createdAt: new Date(now + i), recurringId: r._id, period: o.period,
    }));
    try {
      posted += (await col.insertMany(docs, { ordered: false })).insertedCount;
    } catch (e) {
      // Duplicates mean another request already posted that month; anything else is a real error.
      if (!(e instanceof MongoBulkWriteError) || [e.writeErrors].flat().some((w) => w.code !== 11000)) throw e;
      posted += e.result.insertedCount;
    }
    await (await recurring()).updateOne({ _id: r._id }, { $max: { lastPosted: due[due.length - 1].period } });
  }
  return posted;
}

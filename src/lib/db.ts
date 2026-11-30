import { CATEGORIES, type AccountType } from "./constants";
import { MongoClient, type Db, type Collection, ObjectId } from "mongodb";

type UserDoc = {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  /** Session version; bumped to sign out all existing sessions. */
  sv?: number;
  /** One-time recovery codes for resetting a forgotten password, stored as SHA-256 hashes. */
  recovery?: { hash: string; used: boolean }[];
  settings: { efStart: number; theme?: "system" | "light" | "dark"; cats?: Partial<Record<"exp" | "inc" | "sav" | "inv", string[]>> };
  createdAt: Date;
};
export type EntryDoc = {
  _id: ObjectId;
  userId: ObjectId;
  kind: "exp" | "inc" | "sav" | "inv";
  amt: number;
  date: string;
  cat: string;
  note: string;
  client: string;
  sample: boolean;
  createdAt: Date;
  accountId?: ObjectId;
  /** Set on entries posted by a recurring rule. */
  recurringId?: ObjectId;
  /** YYYY-MM the recurring rule posted this entry for. */
  period?: string;
  /** Set on entries imported from a bank statement, so the same row isn't imported twice. */
  importRef?: string;
};
export type RecurringDoc = {
  _id: ObjectId;
  userId: ObjectId;
  kind: "exp" | "inc" | "sav" | "inv";
  amt: number;
  cat: string;
  note: string;
  client: string;
  accountId?: ObjectId;
  day: number;
  start: string;
  end: string;
  active: boolean;
  lastPosted: string;
  createdAt: Date;
};

// Reuse one client across hot reloads and serverless invocations.
const g = globalThis as unknown as { _mongo?: Promise<MongoClient>; _indexes?: Promise<unknown> };

function client(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g._mongo) {
    // Forget a failed connect so the next request retries instead of failing forever.
    g._mongo = new MongoClient(uri, { maxPoolSize: 10 }).connect().catch((e) => {
      g._mongo = undefined;
      throw e;
    });
  }
  return g._mongo;
}

export async function db(): Promise<Db> {
  const d = (await client()).db(process.env.MONGODB_DB || "finance");
  if (!g._indexes) {
    g._indexes = Promise.all([
      d.collection("users").createIndex({ email: 1 }, { unique: true }),
      d.collection("entries").createIndex({ userId: 1, date: -1 }),
      // One posted entry per rule per month, even if two requests race.
      d.collection("entries").createIndex({ recurringId: 1, period: 1 }, { unique: true, partialFilterExpression: { recurringId: { $exists: true } } }),
      d.collection("recurring").createIndex({ userId: 1 }),
      d.collection("accounts").createIndex({ userId: 1 }),
      d.collection("transfers").createIndex({ userId: 1, date: -1 }),
      d.collection("holdings").createIndex({ userId: 1 }),
      d.collection("entries").createIndex({ userId: 1, importRef: 1 }, { partialFilterExpression: { importRef: { $exists: true } } }),
    ]).catch((e) => {
      g._indexes = undefined;
      throw e;
    });
  }
  await g._indexes;
  return d;
}

export async function users(): Promise<Collection<UserDoc>> {
  return (await db()).collection<UserDoc>("users");
}
export async function entries(): Promise<Collection<EntryDoc>> {
  return (await db()).collection<EntryDoc>("entries");
}

export type AccountDoc = {
  _id: ObjectId;
  userId: ObjectId;
  name: string;
  bank: string;
  type: AccountType;
  custom?: string;
  opening: number;
  archived: boolean;
  createdAt: Date;
};
export type TransferDoc = { _id: ObjectId; userId: ObjectId; from: ObjectId; to: ObjectId; amt: number; date: string; note: string; createdAt: Date };

export async function accounts(): Promise<Collection<AccountDoc>> {
  return (await db()).collection<AccountDoc>("accounts");
}
export async function transfers(): Promise<Collection<TransferDoc>> {
  return (await db()).collection<TransferDoc>("transfers");
}
export const toAccount = (d: AccountDoc) => ({
  id: d._id.toHexString(), name: d.name, bank: d.bank, type: d.type, custom: d.custom || "", opening: d.opening, archived: d.archived, createdAt: d.createdAt.getTime(),
});
export const toTransfer = (d: TransferDoc) => ({
  id: d._id.toHexString(), from: d.from.toHexString(), to: d.to.toHexString(), amt: d.amt, date: d.date, note: d.note, createdAt: d.createdAt.getTime(),
});

export type HoldingDoc = {
  _id: ObjectId;
  userId: ObjectId;
  type: "stock" | "mf";
  /** Yahoo symbol (RELIANCE.NS) for stocks, AMFI scheme code for funds. */
  code: string;
  name: string;
  isin: string;
  qty: number;
  avg: number;
  createdAt: Date;
};
export async function holdings(): Promise<Collection<HoldingDoc>> {
  return (await db()).collection<HoldingDoc>("holdings");
}

/** The user's account with this id, or null. Guards every write that names an account. */
export async function ownAccount(userId: ObjectId, id: string | undefined): Promise<AccountDoc | null> {
  const _id = id ? oid(id) : null;
  return _id ? (await accounts()).findOne({ _id, userId }) : null;
}

/**
 * Makes sure the user has at least one account and that every entry and rule belongs to one.
 * The first run creates "Main account" and moves all existing data into it, so nothing breaks.
 */
export async function ensureAccounts(userId: ObjectId): Promise<ObjectId> {
  const col = await accounts();
  let first = await col.find({ userId, archived: false }).sort({ createdAt: 1 }).limit(1).next();
  if (!first) first = await col.find({ userId }).sort({ createdAt: 1 }).limit(1).next();
  if (!first) {
    first = { _id: new ObjectId(), userId, name: "Main account", bank: "", type: "savings", opening: 0, archived: false, createdAt: new Date() };
    await col.insertOne(first);
  }
  const none = { userId, accountId: { $exists: false } };
  await Promise.all([
    (await entries()).updateMany(none, { $set: { accountId: first._id } }),
    (await recurring()).updateMany(none, { $set: { accountId: first._id } }),
  ]);
  return first._id;
}

/** The account id to store: the named one if it is the user's, the default if none was named, null if invalid. */
export async function resolveAccount(userId: ObjectId, id: string | undefined): Promise<ObjectId | null> {
  if (!id) return ensureAccounts(userId);
  return (await ownAccount(userId, id))?._id ?? null;
}

/** Saves a category the user typed so it shows in their dropdowns next time. */
export async function rememberCategory(userId: ObjectId, kind: EntryDoc["kind"], cat: string) {
  if (CATEGORIES[kind].includes(cat)) return;
  await (await users()).updateOne({ _id: userId }, { $addToSet: { [`settings.cats.${kind}`]: cat } });
}

export async function recurring(): Promise<Collection<RecurringDoc>> {
  return (await db()).collection<RecurringDoc>("recurring");
}

export function toRule(d: RecurringDoc) {
  return {
    id: d._id.toHexString(),
    kind: d.kind,
    amt: d.amt,
    cat: d.cat,
    note: d.note,
    client: d.client,
    accountId: d.accountId?.toHexString(),
    day: d.day,
    start: d.start,
    end: d.end,
    active: d.active,
    lastPosted: d.lastPosted,
    createdAt: d.createdAt.getTime(),
  };
}

export function toEntry(d: EntryDoc) {
  return {
    id: d._id.toHexString(),
    kind: d.kind,
    amt: d.amt,
    date: d.date,
    cat: d.cat,
    note: d.note,
    client: d.client,
    sample: d.sample,
    accountId: d.accountId?.toHexString(),
    recurring: !!d.recurringId,
    createdAt: d.createdAt.getTime(),
  };
}

export function oid(id: string): ObjectId | null {
  return ObjectId.isValid(id) && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

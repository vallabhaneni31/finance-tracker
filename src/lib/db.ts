import { MongoClient, type Db, type Collection, ObjectId } from "mongodb";

type UserDoc = {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  settings: { efStart: number };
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
};

// Reuse one client across hot reloads and serverless invocations.
const g = globalThis as unknown as { _mongo?: Promise<MongoClient>; _indexes?: Promise<unknown> };

function client(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g._mongo) g._mongo = new MongoClient(uri, { maxPoolSize: 10 }).connect();
  return g._mongo;
}

export async function db(): Promise<Db> {
  const d = (await client()).db(process.env.MONGODB_DB || "finance");
  if (!g._indexes) {
    g._indexes = Promise.all([
      d.collection("users").createIndex({ email: 1 }, { unique: true }),
      d.collection("entries").createIndex({ userId: 1, date: -1 }),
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
    createdAt: d.createdAt.getTime(),
  };
}

export function oid(id: string): ObjectId | null {
  return ObjectId.isValid(id) && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

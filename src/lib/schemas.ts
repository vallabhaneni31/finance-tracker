import { z } from "zod";
import { ACCOUNT_TYPES, KINDS, THEMES } from "./constants";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Pick an account");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export const entryInput = z
  .object({
    kind: z.enum(KINDS),
    amt: z.number().positive().max(1e10),
    date: isoDate,
    cat: z.string().trim().min(1, "Pick a category").max(40),
    note: z.string().max(120).optional().default(""),
    client: z.string().max(60).optional().default(""),
    accountId: objectId.optional(),
  })
  .transform((e) => ({ ...e, note: e.note.trim(), client: e.kind === "inc" ? e.client.trim() : "" }));
export type EntryInput = z.infer<typeof entryInput>;

const ym = z.string().regex(/^\d{4}-\d{2}$/, "Month must be YYYY-MM");

export const ruleInput = z
  .object({
    kind: z.enum(KINDS),
    amt: z.number().positive().max(1e10),
    cat: z.string().trim().min(1, "Pick a category").max(40),
    note: z.string().max(120).optional().default(""),
    client: z.string().max(60).optional().default(""),
    accountId: objectId.optional(),
    day: z.number().int().min(1).max(31),
    start: ym,
    end: z.union([ym, z.literal("")]).optional().default(""),
    active: z.boolean().optional().default(true),
  })
  .refine((r) => !r.end || r.end >= r.start, { message: "End month is before the start month", path: ["end"] })
  .transform((r) => ({ ...r, note: r.note.trim(), client: r.kind === "inc" ? r.client.trim() : "" }));
export type RuleInput = z.infer<typeof ruleInput>;

export const settingsInput = z
  .object({
    efStart: z.number().min(0).max(1e10),
    theme: z.enum(THEMES),
    /** Your own categories, per type. */
    cats: z.object(Object.fromEntries(KINDS.map((k) => [k, z.array(z.string().trim().min(1).max(40)).max(100)])) as Record<(typeof KINDS)[number], z.ZodArray<z.ZodString>>).partial(),
  })
  .partial()
  .refine((s) => Object.keys(s).length > 0, "Nothing to save");

export const accountInput = z.object({
  name: z.string().trim().min(1, "Give the account a name").max(40),
  bank: z.string().trim().max(40).optional().default(""),
  type: z.enum(ACCOUNT_TYPES),
  /** Your own type name when type is "other", e.g. "PPF" or "Chit fund". */
  custom: z.string().trim().max(30).optional().default(""),
  opening: z.number().min(-1e10).max(1e10),
  archived: z.boolean().optional().default(false),
});
export type AccountInput = z.infer<typeof accountInput>;

export const holdingInput = z.object({
  type: z.enum(["stock", "mf"]),
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(120),
  isin: z.string().trim().max(20).optional().default(""),
  qty: z.number().positive().max(1e9),
  avg: z.number().min(0).max(1e9),
});
export type HoldingInput = z.infer<typeof holdingInput>;

export const holdingImport = z.object({
  replace: z.boolean().optional().default(false),
  rows: z.array(z.object({
    type: z.enum(["stock", "mf"]), name: z.string().max(160), isin: z.string().max(20), symbol: z.string().max(40), qty: z.number().positive(), avg: z.number().min(0),
  })).min(1).max(300),
});

export const transferInput = z
  .object({ from: objectId, to: objectId, amt: z.number().positive().max(1e10), date: isoDate, note: z.string().max(120).optional().default("") })
  .refine((t) => t.from !== t.to, { message: "Pick two different accounts", path: ["to"] })
  .transform((t) => ({ ...t, note: t.note.trim() }));
export type TransferInput = z.infer<typeof transferInput>;

export const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

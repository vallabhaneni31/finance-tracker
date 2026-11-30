import { z } from "zod";
import { CATEGORIES, KINDS } from "./constants";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export const entryInput = z
  .object({
    kind: z.enum(KINDS),
    amt: z.number().positive().max(1e10),
    date: isoDate,
    cat: z.string().min(1).max(40),
    note: z.string().max(120).optional().default(""),
    client: z.string().max(60).optional().default(""),
  })
  .refine((e) => CATEGORIES[e.kind].includes(e.cat), { message: "Unknown category for this type", path: ["cat"] })
  .transform((e) => ({ ...e, note: e.note.trim(), client: e.kind === "inc" ? e.client.trim() : "" }));
export type EntryInput = z.infer<typeof entryInput>;

const ym = z.string().regex(/^\d{4}-\d{2}$/, "Month must be YYYY-MM");

export const ruleInput = z
  .object({
    kind: z.enum(KINDS),
    amt: z.number().positive().max(1e10),
    cat: z.string().min(1).max(40),
    note: z.string().max(120).optional().default(""),
    client: z.string().max(60).optional().default(""),
    day: z.number().int().min(1).max(31),
    start: ym,
    end: z.union([ym, z.literal("")]).optional().default(""),
    active: z.boolean().optional().default(true),
  })
  .refine((r) => CATEGORIES[r.kind].includes(r.cat), { message: "Unknown category for this type", path: ["cat"] })
  .refine((r) => !r.end || r.end >= r.start, { message: "End month is before the start month", path: ["end"] })
  .transform((r) => ({ ...r, note: r.note.trim(), client: r.kind === "inc" ? r.client.trim() : "" }));
export type RuleInput = z.infer<typeof ruleInput>;

export const settingsInput = z.object({ efStart: z.number().min(0).max(1e10) });

export const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

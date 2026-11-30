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

export const settingsInput = z.object({ efStart: z.number().min(0).max(1e10) });

export const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

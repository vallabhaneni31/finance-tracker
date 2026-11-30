import { createHash, randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

/** Eight codes like "K7QX-M2PA", about 40 bits each. */
export function newCodes(n = 8): string[] {
  return [...Array(n)].map(() => {
    const b = randomBytes(8);
    const s = [...b].map((x) => ALPHABET[x % ALPHABET.length]).join("");
    return s.slice(0, 4) + "-" + s.slice(4, 8);
  });
}

export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const hashCode = (c: string) => createHash("sha256").update("ft-recovery:" + normalizeCode(c)).digest("hex");

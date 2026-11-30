import { describe, expect, it } from "vitest";
import { hashCode, newCodes, normalizeCode } from "@/lib/recovery";

describe("recovery codes", () => {
  it("makes 8 distinct XXXX-XXXX codes without look-alike characters", () => {
    const c = newCodes();
    expect(c).toHaveLength(8);
    expect(new Set(c).size).toBe(8);
    for (const x of c) expect(x).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
  it("matches a code typed in lower case, with spaces or without the dash", () => {
    const [c] = newCodes(1);
    expect(hashCode(c.toLowerCase())).toBe(hashCode(c));
    expect(hashCode(c.replace("-", ""))).toBe(hashCode(c));
    expect(hashCode(` ${c} `)).toBe(hashCode(c));
    expect(normalizeCode("ab cd-ef gh")).toBe("ABCDEFGH");
  });
});

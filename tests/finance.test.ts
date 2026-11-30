import { describe, expect, it } from "vitest";
import { avgSpend, emergencyFund, groupSum, inrShort, insights, shiftMonth, totals } from "@/lib/finance";
import { entryInput } from "@/lib/schemas";
import { sampleEntries } from "@/lib/sample";
import type { Entry } from "@/lib/types";

let n = 0;
const e = (p: Partial<Entry>): Entry => ({ id: String(n++), kind: "exp", amt: 0, date: "2026-11-01", cat: "Rent", note: "", client: "", sample: false, createdAt: n, ...p });

describe("month helpers", () => {
  it("shifts across year boundaries", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });
  it("formats compact rupees", () => {
    expect(inrShort(950)).toBe("₹950");
    expect(inrShort(45200)).toBe("₹45k");
    expect(inrShort(125000)).toBe("₹1.3L");
    expect(inrShort(-2000)).toBe("-₹2k");
  });
});

describe("totals and groups", () => {
  const es = [
    e({ kind: "inc", amt: 50000, cat: "Upwork", client: "A" }),
    e({ kind: "exp", amt: 14000, cat: "Rent" }),
    e({ kind: "exp", amt: 6000, cat: "Food & groceries" }),
    e({ kind: "exp", amt: 9000, cat: "Rent", date: "2026-10-01" }),
    e({ kind: "sav", amt: 8000, cat: "Emergency fund" }),
  ];
  it("sums one month by kind", () => {
    expect(totals(es, "2026-11")).toEqual({ inc: 50000, exp: 20000, sav: 8000, inv: 0 });
  });
  it("groups largest first", () => {
    expect(groupSum(es.filter((x) => x.kind === "exp" && x.date.startsWith("2026-11")))).toEqual([["Rent", 14000], ["Food & groceries", 6000]]);
  });
  it("averages spend over months that have spending", () => {
    expect(avgSpend(es, "2026-11")).toBe(14500);
  });
  it("adds the starting balance to emergency fund savings", () => {
    expect(emergencyFund(es, { efStart: 10000 }, "2026-11")).toBe(18000);
    expect(emergencyFund(es, { efStart: 10000 }, "2026-10")).toBe(10000);
  });
  it("reports savings rate and top category", () => {
    const t = insights(es, { efStart: 0 }, "2026-11").map((i) => i.title);
    expect(t).toContain("Savings rate 60%");
    expect(t).toContain("Rent took 70% of spending");
  });
});

describe("validation and sample data", () => {
  it("accepts your own categories but not an empty one", () => {
    expect(entryInput.safeParse({ kind: "exp", amt: 10, date: "2026-11-01", cat: "Pet care" }).success).toBe(true);
    expect(entryInput.safeParse({ kind: "exp", amt: 10, date: "2026-11-01", cat: "  " }).success).toBe(false);
  });
  it("drops client on non-income entries", () => {
    const r = entryInput.parse({ kind: "exp", amt: 10, date: "2026-11-01", cat: "Rent", client: "X" });
    expect(r.client).toBe("");
  });
  it("generates valid sample entries that never land in the future", () => {
    const today = new Date(2026, 10, 3);
    const list = sampleEntries(today);
    expect(list.length).toBeGreaterThan(50);
    for (const x of list) {
      expect(entryInput.safeParse(x).success).toBe(true);
      expect(x.date <= "2026-11-03").toBe(true);
    }
  });
});

import { accountBalances } from "@/lib/finance";
describe("accountBalances", () => {
  const acc = (id: string, opening: number) => ({ id, name: id, bank: "", type: "savings" as const, opening, archived: false, createdAt: 0 });
  const ent = (accountId: string | undefined, kind: "inc" | "exp" | "sav" | "inv", amt: number, date = "2026-11-10") =>
    ({ id: Math.random().toString(), kind, amt, date, cat: "x", note: "", client: "", sample: false, createdAt: 0, accountId });
  it("adds income, subtracts the rest, applies transfers and opening balances", () => {
    const m = accountBalances([acc("a", 1000), acc("card", -2000)],
      [ent("a", "inc", 50000), ent("a", "exp", 5000), ent("a", "inv", 10000), ent("card", "exp", 3000), ent(undefined, "exp", 100)],
      [{ id: "t", from: "a", to: "card", amt: 5000, date: "2026-11-20", note: "", createdAt: 0 }]);
    expect(m.get("a")).toBe(1000 + 50000 - 5000 - 10000 - 100 - 5000);
    expect(m.get("card")).toBe(-2000 - 3000 + 5000);
  });
  it("respects the cut-off date", () => {
    const m = accountBalances([acc("a", 0)], [ent("a", "inc", 100, "2026-12-01")], [], "2026-11-30");
    expect(m.get("a")).toBe(0);
  });
});

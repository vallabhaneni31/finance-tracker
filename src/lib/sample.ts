// Six months of example data so a new user can see the app working. Every entry is flagged sample: true.
import { monthKey, pad, shiftMonth } from "./finance";
import type { EntryInput } from "./schemas";

export function sampleEntries(today = new Date()): EntryInput[] {
  const base = monthKey(today.getFullYear(), today.getMonth());
  const inc: [string, number, string][][] = [
    [["Upwork", 42000, "Northwind Labs"], ["Fiverr", 8500, ""]],
    [["Upwork", 18000, "Northwind Labs"], ["Contra", 15000, "Pixel & Co"]],
    [["Upwork", 61000, "Northwind Labs"], ["Direct client", 12000, "Sharma Interiors"]],
    [["Fiverr", 6200, ""], ["Contra", 9000, "Pixel & Co"]],
    [["Upwork", 48000, "Northwind Labs"], ["Direct client", 20000, "Sharma Interiors"]],
    [["Upwork", 35000, "Northwind Labs"], ["Fiverr", 7400, ""], ["Contra", 12000, "Pixel & Co"]],
  ];
  const exp: [string, number, number][] = [["Rent", 14000, 1], ["Food & groceries", 6500, 5], ["Eating out", 2800, 12], ["Transport", 1900, 9], ["Bills & recharge", 1350, 3], ["Subscriptions", 650, 2], ["Work tools", 1700, 6], ["Family", 4000, 10]];
  const extra: [string, number][] = [["Shopping", 3200], ["Health", 1500], ["Travel", 7800], ["Shopping", 2100], ["Eating out", 1500], ["Health", 900]];
  const out: EntryInput[] = [];
  for (let i = 5; i >= 0; i--) {
    const k = shiftMonth(base, -i), mi = 5 - i;
    const last = i === 0 ? today.getDate() : 28;
    const day = (n: number) => `${k}-${pad(Math.min(n, last))}`;
    const add = (e: Omit<EntryInput, "note" | "client"> & Partial<EntryInput>) => out.push({ note: "", client: "", ...e });
    inc[mi].forEach(([cat, amt, client], j) => add({ kind: "inc", cat, amt, client, date: day(8 + j * 9) }));
    exp.forEach(([cat, a, d]) => add({ kind: "exp", cat, amt: Math.round(a * (0.9 + ((mi * 7 + d) % 5) / 20)), date: day(d) }));
    add({ kind: "exp", cat: extra[mi][0], amt: extra[mi][1], date: day(18) });
    add({ kind: "inv", cat: "Mutual fund SIP", amt: 3000, date: day(5), note: "Index fund SIP" });
    if (mi % 2 === 0) add({ kind: "sav", cat: "Emergency fund", amt: 8000, date: day(20), note: "Liquid fund" });
    if (mi === 2) add({ kind: "inv", cat: "PPF", amt: 5000, date: day(15) });
  }
  return out;
}

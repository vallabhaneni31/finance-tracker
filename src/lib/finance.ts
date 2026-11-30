// Pure calculations shared by the dashboard and tests. No I/O here.
import { EMERGENCY_MONTHS, FREELANCE_SOURCES, TARGET_SAVINGS_RATE, type Kind } from "./constants";
import type { Account, Entry, Settings, Transfer } from "./types";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const inrFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const inr = (n: number) => inrFmt.format(Math.round(n || 0));
/** Compact rupees: ₹950, ₹45k, ₹1.2L, ₹12L. */
export function inrShort(n: number): string {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  if (a >= 1e5) return s + "₹" + (a / 1e5).toFixed(a >= 1e6 ? 0 : 1).replace(/\.0$/, "") + "L";
  if (a >= 1e3) return s + "₹" + Math.round(a / 1e3) + "k";
  return s + "₹" + Math.round(a);
}

export const pad = (n: number) => String(n).padStart(2, "0");
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (y: number, m0: number) => {
  const d = new Date(y, m0, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const shiftMonth = (k: string, n: number) => {
  const [y, m] = k.split("-").map(Number);
  return monthKey(y, m - 1 + n);
};
export const monthName = (k: string) => MONTHS[+k.slice(5, 7) - 1] + " " + k.slice(0, 4);
export const monthShort = (k: string) => MONTHS[+k.slice(5, 7) - 1];

export type Totals = Record<Kind, number>;

export const inMonth = (es: Entry[], k: string) => es.filter((e) => e.date.slice(0, 7) === k);

export function totals(es: Entry[], k: string): Totals {
  const t: Totals = { exp: 0, inc: 0, sav: 0, inv: 0 };
  for (const e of inMonth(es, k)) t[e.kind] += e.amt;
  return t;
}

/** Sum amounts grouped by a field, largest first. */
export function groupSum(es: Entry[], field: "cat" | "client" = "cat"): [string, number][] {
  const m = new Map<string, number>();
  for (const e of es) {
    const key = e[field] || "Other";
    m.set(key, (m.get(key) || 0) + e.amt);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** Average monthly spend over the 3 months ending at k, ignoring months with nothing logged. */
export function avgSpend(es: Entry[], k: string): number {
  const v = [0, 1, 2].map((i) => totals(es, shiftMonth(k, -i)).exp).filter((x) => x > 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}

/** Emergency fund balance at the end of month k. */
export function emergencyFund(es: Entry[], settings: Pick<Settings, "efStart">, k: string): number {
  const end = k + "-31";
  return (
    (settings.efStart || 0) +
    es.filter((e) => e.kind === "sav" && e.cat === "Emergency fund" && e.date <= end).reduce((a, e) => a + e.amt, 0)
  );
}

/**
 * Balance of each account at the end of `upto` (YYYY-MM-DD). Income adds; spending, savings and
 * investments leave the account (into an FD, fund or the shop); transfers move money between accounts.
 * Entries with no account count against `fallbackId`.
 */
export function accountBalances(accounts: Account[], es: Entry[], ts: Transfer[], upto = "9999-12-31", fallbackId = accounts[0]?.id): Map<string, number> {
  const m = new Map(accounts.map((a) => [a.id, a.opening]));
  const add = (id: string | undefined, v: number) => { if (id && m.has(id)) m.set(id, m.get(id)! + v); };
  for (const e of es) if (e.date <= upto) add(e.accountId || fallbackId, e.kind === "inc" ? e.amt : -e.amt);
  for (const t of ts) if (t.date <= upto) { add(t.from, -t.amt); add(t.to, t.amt); }
  return m;
}

export type Insight = { tone: "ok" | "warn" | ""; title: string; body: string };

export function insights(es: Entry[], settings: Pick<Settings, "efStart">, k: string): Insight[] {
  const out: Insight[] = [];
  const s = totals(es, k), mon = monthShort(k);
  const avg = avgSpend(es, k), have = emergencyFund(es, settings, k);

  if (s.inc > 0) {
    const r = (s.inc - s.exp) / s.inc;
    if (r >= TARGET_SAVINGS_RATE) out.push({ tone: "ok", title: `Savings rate ${Math.round(r * 100)}%`, body: "Above the 20% that gives a freelancer room for slow months." });
    else if (r >= 0) out.push({ tone: "warn", title: `Savings rate ${Math.round(r * 100)}%`, body: "Below 20%. With irregular income, aim to keep at least a fifth of each payment." });
    else out.push({ tone: "warn", title: `Spending beat income by ${inr(s.exp - s.inc)}`, body: "This month ran on savings. Check the top category first." });
  }

  const cats = groupSum(inMonth(es, k).filter((e) => e.kind === "exp"));
  if (cats.length) {
    const [c, v] = cats[0];
    const pv = inMonth(es, shiftMonth(k, -1)).filter((e) => e.kind === "exp" && e.cat === c).reduce((a, e) => a + e.amt, 0);
    out.push({
      tone: "",
      title: `${c} took ${Math.round((v / s.exp) * 100)}% of spending`,
      body: `${inr(v)} in ${mon}` + (pv ? `, ${v >= pv ? "up" : "down"} ${inr(Math.abs(v - pv))} on last month.` : "."),
    });
  }

  const six = [...Array(6)].map((_, i) => totals(es, shiftMonth(k, -i)).inc).filter((v) => v > 0);
  if (six.length >= 3) {
    const lo = Math.min(...six), hi = Math.max(...six);
    out.push({
      tone: lo < avg ? "warn" : "",
      title: `Income ranged ${inrShort(lo)} to ${inrShort(hi)}`,
      body: "Over the last six months. Fixed costs should fit inside your lowest month, not your average." + (lo < avg ? " Your lowest month did not cover your usual spend." : ""),
    });
  }

  const free = [...Array(6)].flatMap((_, i) => inMonth(es, shiftMonth(k, -i))).filter((e) => e.kind === "inc" && FREELANCE_SOURCES.includes(e.cat) && e.client);
  const cl = groupSum(free, "client");
  const ft = cl.reduce((a, r) => a + r[1], 0);
  if (cl.length && cl[0][1] / ft > 0.5) {
    out.push({ tone: "warn", title: `${cl[0][0]} brought ${Math.round((cl[0][1] / ft) * 100)}% of freelance income`, body: "Over six months. Losing one client would cut most of your income; worth adding another." });
  }

  if (avg) {
    const m = have / avg;
    out.push({
      tone: m >= EMERGENCY_MONTHS ? "ok" : m < 3 ? "warn" : "",
      title: `Emergency fund covers ${m.toFixed(1)} months`,
      body: m >= EMERGENCY_MONTHS ? "You have hit the six-month target." : `Top it up from good months until it reaches ${inr(avg * EMERGENCY_MONTHS)}.`,
    });
  }

  const y = +k.slice(0, 4), fyStart = `${+k.slice(5, 7) >= 4 ? y : y - 1}-04-01`;
  const fyFree = es.filter((e) => e.kind === "inc" && FREELANCE_SOURCES.includes(e.cat) && e.date >= fyStart && e.date <= k + "-31").reduce((a, e) => a + e.amt, 0);
  if (fyFree > 0) {
    out.push({ tone: "", title: `Freelance income this financial year: ${inr(fyFree)}`, body: "Advance tax applies once your tax for the year passes ₹10,000. Under the presumptive scheme (44ADA) it is all due by 15 March." });
  }
  return out;
}

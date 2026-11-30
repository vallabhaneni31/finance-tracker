// Turns a bank statement (rows from CSV, Excel or PDF text) into entries we can import. No I/O here.
import type { Kind } from "./constants";

/** One transaction read from the statement, before you review it. */
export type StatementTxn = { date: string; desc: string; amt: number; dir: "dr" | "cr" };
/** A reviewed row sent to the server. `ref` lets a re-import of the same statement skip rows already in. */
export type ImportRow = { date: string; kind: Kind; amt: number; cat: string; note: string; ref: string };

/** Column positions in the sheet. -1 means the column isn't there. */
export type Mapping = { header: number; date: number; desc: number; debit: number; credit: number; amount: number; type: number };

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCMonth() === m - 1 ? `${y}-${pad(m)}-${pad(d)}` : null;
};

/** Reads Indian statement dates: 05/04/2025, 05-04-25, 05.04.2025, 05-Apr-2025, 05 Apr 25, 2025-04-05, Excel serials and Date objects. */
export function parseDate(v: unknown): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "number") {
    // Excel day number (1900 system). 30000 is 1982, 80000 is 2119.
    if (v > 30000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
    return null;
  }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:\b|T)/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?!\d)/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})[-/.\s]?([A-Za-z]{3,4})[A-Za-z]*[-/.,\s]+'?(\d{2}|\d{4})(?!\d)/);
  if (m && MONTHS[m[2].toLowerCase()]) return iso(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  return null;
}

/** Reads an amount like "1,23,456.78", "₹ 500", "500.00 Dr", "(500.00)" or "-500". dir is set when the text says Dr/Cr. */
export function parseAmount(v: unknown): { n: number; dir?: "dr" | "cr" } {
  if (typeof v === "number") return { n: v };
  let s = String(v ?? "").trim();
  if (!s) return { n: NaN };
  let dir: "dr" | "cr" | undefined;
  const tag = s.match(/\(?\b(dr|cr|debit|credit)\b\.?\)?\s*$/i);
  if (tag) { dir = /^d/i.test(tag[1]) ? "dr" : "cr"; s = s.slice(0, tag.index).trim(); }
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s);
  const n = parseFloat(s.replace(/rs\.?|inr|₹|[,\s()+-]/gi, ""));
  if (!Number.isFinite(n)) return { n: NaN };
  return { n: neg ? -n : n, dir };
}

const lc = (r: unknown[]) => r.map((c) => String(c ?? "").trim().toLowerCase().replace(/\s+/g, " "));

function classify(h: string): keyof Omit<Mapping, "header"> | "value" | "balance" | null {
  if (!h) return null;
  if (/balance|^bal\.?$/.test(h)) return "balance";
  if (/dr\s*\/\s*cr|cr\s*\/\s*dr|debit\s*\/\s*credit|^type$|txn type|transaction type|^dr\/cr$/.test(h)) return "type";
  if (/value d(ate|t)/.test(h)) return "value";
  if (/date|^dt\.?$/.test(h)) return "date";
  if (/narration|description|particulars|remarks|details|^desc/.test(h)) return "desc";
  if (/withdraw|debit|^dr\.?$|\(dr\)|paid out|money out/.test(h)) return "debit";
  if (/deposit|credit|^cr\.?$|\(cr\)|paid in|money in/.test(h)) return "credit";
  if (/amount|^amt|^rs\.?$|^inr$/.test(h)) return "amount";
  return null;
}

/** Finds the header row and its columns. Returns null if the sheet has no recognisable header. */
export function detectMapping(rows: unknown[][]): Mapping | null {
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const m = mappingFromHeader(lc(rows[i]));
    if (m) return { ...m, header: i };
  }
  return null;
}

function mappingFromHeader(h: string[]): Omit<Mapping, "header"> | null {
  const m = { date: -1, desc: -1, debit: -1, credit: -1, amount: -1, type: -1 };
  let value = -1;
  h.forEach((c, i) => {
    const k = classify(c);
    if (k === "value") { if (value < 0) value = i; }
    else if (k && k !== "balance" && m[k] < 0) m[k] = i;
  });
  if (m.date < 0) m.date = value; // only a value date: use it
  const money = (m.debit >= 0 && m.credit >= 0) || m.amount >= 0;
  return m.date >= 0 && m.desc >= 0 && money ? m : null;
}

/** Reads transactions under the header. Rows without a date continue the previous row's description. */
export function extractTxns(rows: unknown[][], m: Mapping): StatementTxn[] {
  const out: StatementTxn[] = [];
  let last: StatementTxn | null = null;
  for (const r of rows.slice(m.header + 1)) {
    const desc = String(r[m.desc] ?? "").replace(/\s+/g, " ").trim();
    const date = parseDate(r[m.date]);
    if (!date) {
      // A wrapped narration line: no date, no money, just more text.
      const hasMoney = [m.debit, m.credit, m.amount].some((i) => i >= 0 && Number.isFinite(parseAmount(r[i]).n) && parseAmount(r[i]).n !== 0);
      if (last && desc && !hasMoney && String(r[m.date] ?? "").trim() === "") last.desc = `${last.desc} ${desc}`.slice(0, 300);
      else last = null;
      continue;
    }
    if (/opening balance|closing balance|^b\/f$|brought forward|carried forward/i.test(desc)) { last = null; continue; }
    let amt = NaN, dir: "dr" | "cr" | undefined;
    if (m.debit >= 0 || m.credit >= 0) {
      const d = m.debit >= 0 ? parseAmount(r[m.debit]).n : NaN;
      const c = m.credit >= 0 ? parseAmount(r[m.credit]).n : NaN;
      if (Math.abs(d) > 0) { amt = Math.abs(d); dir = "dr"; }
      else if (Math.abs(c) > 0) { amt = Math.abs(c); dir = "cr"; }
    }
    if (!(amt > 0) && m.amount >= 0) {
      const a = parseAmount(r[m.amount]);
      if (Number.isFinite(a.n) && a.n !== 0) {
        amt = Math.abs(a.n);
        const t = m.type >= 0 ? String(r[m.type] ?? "").trim().toLowerCase() : "";
        dir = /^(dr|d|debit|withdrawal)\b/.test(t) ? "dr" : /^(cr|c|credit|deposit)\b/.test(t) ? "cr" : a.dir ?? (a.n < 0 ? "dr" : "cr");
      }
    }
    if (!(amt > 0) || !dir) { last = null; continue; }
    last = { date, desc: desc || "(no description)", amt: Math.round(amt * 100) / 100, dir };
    out.push(last);
  }
  return out;
}

/** Header names in the order they appear, for the "pick your columns" fallback. */
export function headerOptions(rows: unknown[][], header: number) {
  return (rows[header] || []).map((c, i) => ({ i, label: String(c ?? "").trim() || `Column ${i + 1}` }));
}

// ---------- categories ----------

type Rule = [RegExp, Kind, string, ("transfer")?];
// Left edge only, so UPI handles like OLACABS or SWIGGYINSTAMART still match.
const w = (s: string) => new RegExp(`(?<![A-Z])(?:${s})`);
const word = (s: string) => new RegExp(`(?<![A-Z])(?:${s})(?![A-Z])`);

const CREDIT: Rule[] = [
  [w("UPWORK"), "inc", "Upwork"], [w("FIVERR"), "inc", "Fiverr"], [w("CONTRA ?WORK|CONTRA ?INC"), "inc", "Contra"],
  [w("RAPIDO|ROPPEN"), "inc", "Rapido"], [w("UBER"), "inc", "Uber"], [w("OLACABS|ANI TECH") , "inc", "Ola"], [word("OLA"), "inc", "Ola"],
  [w("SWIGGY|BUNDL TECH"), "inc", "Swiggy"], [w("ZOMATO"), "inc", "Zomato"], [w("ZEPTO|KIRANAKART"), "inc", "Zepto"],
  [w("BLINKIT|GROFERS"), "inc", "Blinkit"], [w("URBAN ?COMPANY|URBANCLAP"), "inc", "Urban Company"], [w("AMAZON ?FLEX"), "inc", "Amazon Flex"],
  [w("YOUTUBE|ADSENSE|GOOGLE ASIA"), "inc", "YouTube"],
  [w("PAYONEER|SKYDO|WISE PAYMENTS|TRANSFERWISE|INWARD REMIT|FOREIGN REMIT|FIRC|SWIFT"), "inc", "Direct client"],
  [w("SALARY|SAL CREDIT|SAL FOR") , "inc", "Salary"], [word("SAL"), "inc", "Salary"],
  [w("INT\\.? ?PD|INTEREST|INT\\.? ?CR|DIVIDEND|CASHBACK|REFUND|REVERSAL"), "inc", "Interest & other"],
  [w("SELF|OWN A/?C|OWN ACCOUNT"), "inc", "Interest & other", "transfer"],
];

const DEBIT: Rule[] = [
  [w("CREDIT ?CARD|CC ?PAYMENT|CARD ?PAYMENT|CRED CLUB|CREDCLUB|CC BILL"), "exp", "Other", "transfer"],
  [w("ATM|CASH WDL|CASH WITHDRAWAL|NWD|CASH-?ATM"), "exp", "Other", "transfer"],
  [w("SELF|OWN A/?C|OWN ACCOUNT"), "exp", "Other", "transfer"],
  [w("ZERODHA|UPSTOX|ANGEL ?ONE|ANGEL BROK|DHAN|NSE ?CLEARING|INDIAN CLEARING|ICCL|5PAISA"), "inv", "Stocks"],
  [w("MUTUAL ?FUND|CAMS|KFIN|KARVY|BSE ?STAR|GROWW|NEXTBILLION|KUVERA|PAYTM ?MONEY|COIN ?BY"), "inv", "Mutual fund SIP"], [word("SIP|MF|ACH ?D"), "inv", "Mutual fund SIP"],
  [word("PPF"), "inv", "PPF"], [word("NPS|PRAN"), "inv", "NPS"], [w("SAFEGOLD|AUGMONT|DIGI ?GOLD|SGB"), "inv", "Gold"],
  [word("FD|RD") , "sav", "FD / RD"], [w("FIXED DEP|RECURRING DEP|TD BOOK|RD INST"), "sav", "FD / RD"],
  [w("SWIGGY|ZOMATO|EATSURE|DOMINOS|MCDONALD|KFC|STARBUCKS|BURGER|PIZZA|CAFE|RESTAURANT"), "exp", "Eating out"],
  [w("BIGBASKET|BIG BASKET|BLINKIT|GROFERS|ZEPTO|DMART|AVENUE SUPER|INSTAMART|JIOMART|MORE RETAIL|RELIANCE RETAIL|RATNADEEP|GROCER|KIRANA|SUPERMARKET|VEGETABLE|MILK|DAIRY"), "exp", "Food & groceries"],
  [w("IRCTC|MAKEMYTRIP|MAKE MY TRIP|GOIBIBO|INDIGO|INTERGLOBE|AIR INDIA|AKASA|SPICEJET|CLEARTRIP|IXIGO|REDBUS|YATRA|OYO|AIRBNB|BOOKING\\.COM"), "exp", "Travel"],
  [w("UBER|OLACABS|RAPIDO|ROPPEN|METRO|FASTAG|FUEL|PETROL|HPCL|BPCL|INDIAN OIL|IOCL|SHELL|PARKING|NAMMA YATRI"), "exp", "Transport"], [word("OLA"), "exp", "Transport"],
  [w("NETFLIX|SPOTIFY|HOTSTAR|DISNEY|PRIME ?VIDEO|AMAZON ?PRIME|YOUTUBE ?PREMIUM|GOOGLE ?ONE|APPLE\\.COM|ICLOUD|SONYLIV|ZEE5|JIOCINEMA|AUDIBLE"), "exp", "Subscriptions"],
  [w("GITHUB|FIGMA|OPENAI|CHATGPT|ANTHROPIC|CLAUDE|NOTION|CANVA|ADOBE|VERCEL|AWS|AMAZON WEB|GOOGLE ?CLOUD|DIGITALOCEAN|HOSTINGER|GODADDY|NAMECHEAP|ZOOM|SLACK|LINKEDIN|JETBRAINS|CURSOR"), "exp", "Work tools"],
  [w("AIRTEL|JIO|VODAFONE|VI ?PREPAID|BSNL|ACT FIBER|ACT BROADBAND|HATHWAY|BROADBAND|ELECTRICITY|BESCOM|TSSPDCL|APSPDCL|MSEDCL|TATA ?POWER|ADANI ?ELEC|BILLDESK|BBPS|RECHARGE|DTH|TATA ?PLAY|GAS ?BILL|INDANE|BHARAT ?GAS|HP ?GAS|WATER ?BILL|LIC|INSURANCE|POLICYBAZAAR"), "exp", "Bills & recharge"],
  [w("AMAZON|AMZN|FLIPKART|MYNTRA|AJIO|MEESHO|NYKAA|CROMA|RELIANCE DIGITAL|DECATHLON|IKEA|TATA ?CLIQ|LENSKART"), "exp", "Shopping"],
  [w("APOLLO|PHARM|MEDPLUS|NETMEDS|1MG|TATA ?1MG|PRACTO|HOSPITAL|CLINIC|DIAGNOSTIC|LAB|HEALTH|MEDIC|DENTAL|CULT\\.?FIT|CULTFIT|GYM"), "exp", "Health"],
  [w("RENT|NOBROKER|NO BROKER|HOUSING\\.COM|NESTAWAY|MAINTENANCE|SOCIETY"), "exp", "Rent"],
];

/** Guesses the kind and category from the narration. `transfer` marks money that probably moved between your own accounts. */
export function categorize(desc: string, dir: "dr" | "cr"): { kind: Kind; cat: string; transfer?: boolean } {
  const s = desc.toUpperCase();
  for (const [re, kind, cat, flag] of dir === "cr" ? CREDIT : DEBIT) if (re.test(s)) return { kind, cat, transfer: flag === "transfer" || undefined };
  return dir === "cr" ? { kind: "inc", cat: "Interest & other" } : { kind: "exp", cat: "Other" };
}

/** Short, readable note from a long bank narration: drops UPI/NEFT plumbing and long reference numbers. */
export function cleanNote(desc: string): string {
  const parts = desc.split(/[/|]+|-(?=[A-Z0-9])/).map((p) => p.trim()).filter(Boolean);
  const keep = parts.filter((p) => !/^(UPI|IMPS|NEFT|RTGS|MMT|POS|ECOM|ACH|NACH|INB|IB|BIL|ONL|TO|BY|TRF|TRANSFER|P2A|P2M|DR|CR)$/i.test(p) && !/^[\d\sX*]{6,}$/.test(p) && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(p) && !/@/.test(p));
  const note = (keep.length ? keep.slice(0, 3).join(" · ") : desc).replace(/\s+/g, " ").trim();
  return note.slice(0, 120);
}

// FNV-1a, two seeds, so a re-import of the same statement can be recognised without storing the narration twice.
function fnv(s: string, seed: number) {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
/** Stable id per transaction. Identical rows in one file get #2, #3 so both still import. */
export function importRefs(txns: StatementTxn[]): string[] {
  const seen = new Map<string, number>();
  return txns.map((t) => {
    const key = `${t.date}|${t.amt.toFixed(2)}|${t.dir}|${t.desc.toUpperCase().replace(/[^A-Z0-9]/g, "")}`;
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return `${fnv(key, 2166136261)}${fnv(key, 33554467)}${n > 1 ? "#" + n : ""}`;
  });
}

type PdfItem = { str: string; x: number; y: number; w: number };

function pdfLines(items: PdfItem[]) {
  const lines: { y: number; items: PdfItem[] }[] = [];
  for (const it of items.filter((i) => i.str.trim())) {
    const line = lines.find((l) => Math.abs(l.y - it.y) < 3);
    if (line) line.items.push(it); else lines.push({ y: it.y, items: [it] });
  }
  lines.sort((a, b) => b.y - a.y);
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines;
}

/** Splits one line into cells where the gap between text pieces is wide. */
function byGaps(items: PdfItem[], gap = 6) {
  const cells: { str: string; x0: number; x1: number }[] = [];
  for (const it of items) {
    const c = cells[cells.length - 1];
    if (c && it.x - c.x1 <= gap) { c.str += (it.x - c.x1 > 1 ? " " : "") + it.str.trim(); c.x1 = it.x + it.w; }
    else cells.push({ str: it.str.trim(), x0: it.x, x1: it.x + it.w });
  }
  return cells;
}

/**
 * Rebuilds the statement table from PDF text positions (one array of pieces per page).
 * Finds the header line, then puts every piece below it into the header column it sits under,
 * so an empty Debit or Credit cell stays empty instead of shifting the row.
 */
export function pdfPagesToRows(pages: PdfItem[][]): string[][] {
  let cols: { x0: number; x1: number; label: string }[] | null = null;
  const out: string[][] = [];
  for (const page of pages) {
    for (const line of pdfLines(page)) {
      const cells = byGaps(line.items);
      if (mappingFromHeader(lc(cells.map((c) => c.str)))) {
        cols = cells.map((c) => ({ x0: c.x0, x1: c.x1, label: c.str }));
        out.push(cols.map((c) => c.label));
        continue;
      }
      if (!cols) { out.push(cells.map((c) => c.str)); continue; }
      const row: string[] = cols.map(() => "");
      for (const c of cells) {
        // The column whose header overlaps this cell most; if none overlaps, the nearest one.
        let best = 0, score = -Infinity;
        cols.forEach((h, i) => {
          const overlap = Math.min(c.x1, h.x1) - Math.max(c.x0, h.x0);
          const s = overlap > 0 ? overlap : -Math.min(Math.abs(c.x0 - h.x1), Math.abs(h.x0 - c.x1));
          if (s > score) { score = s; best = i; }
        });
        row[best] = row[best] ? `${row[best]} ${c.str}` : c.str;
      }
      out.push(row);
    }
  }
  return out;
}

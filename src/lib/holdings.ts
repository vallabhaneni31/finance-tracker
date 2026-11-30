// Turns a broker holdings export (Groww or similar, Excel or CSV) into rows we can import. No I/O here.

export type ParsedHolding = { type: "stock" | "mf"; name: string; isin: string; symbol: string; qty: number; avg: number };

const num = (v: unknown) => {
  if (typeof v === "number") return v;
  const n = parseFloat(String(v ?? "").replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : NaN;
};
const find = (h: string[], ...res: RegExp[]) => { for (const re of res) { const i = h.findIndex((c) => re.test(c)); if (i >= 0) return i; } return -1; };

/**
 * Finds the header row (the first row naming both a holding and a quantity), maps columns by name,
 * and reads every row under it that has a name and a positive quantity.
 */
export function parseHoldingRows(rows: unknown[][]): ParsedHolding[] {
  const norm = (r: unknown[]) => r.map((c) => String(c ?? "").trim().toLowerCase());
  const hi = rows.findIndex((r) => {
    const h = norm(r);
    return h.some((c) => /isin|symbol|stock|scheme|fund|company|name/.test(c)) && h.some((c) => /quantity|units|qty/.test(c));
  });
  if (hi < 0) return [];
  const h = norm(rows[hi]);
  const iName = find(h, /scheme name|fund name/, /stock name|company name|security name|instrument/, /^name$|name/);
  const iIsin = find(h, /isin/);
  const iSym = find(h, /symbol|ticker/);
  const iQty = find(h, /quantity|units|qty/);
  const iAvg = find(h, /average.*(price|nav|cost)|avg.*(price|nav|cost)|buy price|purchase (price|nav)|avg\.? ?price/);
  const iInv = find(h, /invested|investment value|buy value|cost value|total cost|amount invested/);
  const mfSheet = h.some((c) => /scheme|fund name|units|nav|folio/.test(c));
  const out: ParsedHolding[] = [];
  for (const r of rows.slice(hi + 1)) {
    const name = iName >= 0 ? String(r[iName] ?? "").trim() : "";
    const isin = iIsin >= 0 ? String(r[iIsin] ?? "").trim().toUpperCase() : "";
    const symbol = iSym >= 0 ? String(r[iSym] ?? "").trim().toUpperCase() : "";
    const qty = num(r[iQty]);
    if (!(name || isin || symbol) || !(qty > 0)) continue;
    if (/^total/i.test(name)) continue;
    let avg = iAvg >= 0 ? num(r[iAvg]) : NaN;
    if (!(avg > 0) && iInv >= 0) avg = num(r[iInv]) / qty;
    const type = isin.startsWith("INF") || (mfSheet && !isin.startsWith("INE")) ? "mf" : "stock";
    out.push({ type, name: name || symbol || isin, isin, symbol, qty, avg: avg > 0 ? +avg.toFixed(4) : 0 });
  }
  return out;
}

/** Splits CSV text into rows, handling quoted fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

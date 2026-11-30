// Free price sources: Yahoo Finance's public chart/search endpoints for NSE/BSE stocks and ETFs,
// and mfapi.in (AMFI data) for mutual fund NAVs. Results are cached in Mongo for 15 minutes.
import { db, type HoldingDoc } from "./db";

const UA = { "user-agent": "Mozilla/5.0 (compatible; MoneyLedger/1.0)", accept: "application/json" };
const TTL = 15 * 60 * 1000;

async function getJson(url: string): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
  return r.json();
}

export type Quote = { price: number; prev: number; asOf: string };
type PriceDoc = { _id: string; price: number; prev: number; asOf: string; at: Date };

async function cached(key: string, load: () => Promise<Quote | null>): Promise<Quote | null> {
  const col = (await db()).collection<PriceDoc>("prices");
  const hit = await col.findOne({ _id: key });
  if (hit && Date.now() - hit.at.getTime() < TTL) return { price: hit.price, prev: hit.prev, asOf: hit.asOf };
  try {
    const q = await load();
    if (q) await col.updateOne({ _id: key }, { $set: { ...q, at: new Date() } }, { upsert: true });
    return q ?? (hit ? { price: hit.price, prev: hit.prev, asOf: hit.asOf } : null);
  } catch {
    // Source down: fall back to the last price we had.
    return hit ? { price: hit.price, prev: hit.prev, asOf: hit.asOf } : null;
  }
}

export function stockQuote(symbol: string) {
  return cached("s:" + symbol, async () => {
    const j = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`);
    const m = j?.chart?.result?.[0]?.meta;
    if (!m || typeof m.regularMarketPrice !== "number") return null;
    return { price: m.regularMarketPrice, prev: m.chartPreviousClose ?? m.previousClose ?? m.regularMarketPrice, asOf: new Date((m.regularMarketTime || 0) * 1000).toISOString() };
  });
}

export function fundNav(code: string) {
  return cached("m:" + code, async () => {
    const j = await getJson(`https://api.mfapi.in/mf/${encodeURIComponent(code)}`);
    const d = j?.data;
    if (!Array.isArray(d) || !d.length) return null;
    const [dd, mm, yy] = String(d[0].date).split("-");
    return { price: parseFloat(d[0].nav), prev: parseFloat(d[1]?.nav ?? d[0].nav), asOf: `${yy}-${mm}-${dd}` };
  });
}

export type Match = { type: "stock" | "mf"; code: string; name: string; exchange?: string };

/** Stocks and ETFs listed in India matching a name, symbol or ISIN. NSE first. */
export async function searchStocks(q: string): Promise<Match[]> {
  const j = await getJson(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0&listsCount=0`);
  const quotes: { symbol: string; shortname?: string; longname?: string; exchDisp?: string; quoteType?: string }[] = j?.quotes || [];
  return quotes
    .filter((x) => /\.(NS|BO)$/.test(x.symbol) && ["EQUITY", "ETF"].includes(x.quoteType || ""))
    .sort((a, b) => Number(b.symbol.endsWith(".NS")) - Number(a.symbol.endsWith(".NS")))
    .map((x) => ({ type: "stock" as const, code: x.symbol, name: x.longname || x.shortname || x.symbol, exchange: x.symbol.endsWith(".NS") ? "NSE" : "BSE" }));
}

/** Mutual fund schemes matching a name. */
export async function searchFunds(q: string): Promise<Match[]> {
  const j = await getJson(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(q)}`);
  return (Array.isArray(j) ? j : []).slice(0, 15).map((x: { schemeCode: number; schemeName: string }) => ({ type: "mf" as const, code: String(x.schemeCode), name: x.schemeName }));
}

/** Best fund match for a name from a statement: prefers the same plan (direct/regular) and option (growth/IDCW). */
export async function bestFund(name: string): Promise<Match | null> {
  const clean = name.replace(/\b(direct|regular|plan|growth|option|idcw|dividend|-)\b/gi, " ").replace(/\s+/g, " ").trim();
  let list = await searchFunds(clean);
  if (!list.length) list = await searchFunds(clean.split(" ").slice(0, 3).join(" "));
  if (!list.length) return null;
  const want = name.toLowerCase();
  const direct = /direct/.test(want) || !/regular/.test(want);
  const growth = !/idcw|dividend/.test(want);
  const score = (m: Match) => {
    const n = m.name.toLowerCase();
    return (/direct/.test(n) === direct ? 2 : 0) + (/growth/.test(n) === growth ? 2 : 0) + (/bonus|segregated/.test(n) ? -3 : 0);
  };
  return [...list].sort((a, b) => score(b) - score(a))[0];
}

/** Holdings with their latest prices, fetched a few at a time. */
export async function withPrices(docs: HoldingDoc[]) {
  const out = [];
  for (let i = 0; i < docs.length; i += 8) {
    out.push(...(await Promise.all(docs.slice(i, i + 8).map(async (d) => {
      const q = await (d.type === "mf" ? fundNav(d.code) : stockQuote(d.code));
      return { id: d._id.toHexString(), type: d.type, code: d.code, name: d.name, isin: d.isin, qty: d.qty, avg: d.avg, price: q?.price ?? null, prev: q?.prev ?? null, asOf: q?.asOf ?? "" };
    }))));
  }
  return out;
}


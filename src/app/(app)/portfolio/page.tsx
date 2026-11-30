"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { inr } from "@/lib/finance";
import { parseCsv, parseHoldingRows, type ParsedHolding } from "@/lib/holdings";
import type { Holding } from "@/lib/types";
import Hero from "@/components/Hero";
import Logo from "@/components/Logo";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";

type Tab = "all" | "stock" | "mf";
const pct = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${(((a - b) / b) * 100).toFixed(2)}%` : "—");
const qtyFmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(3));
const shortName = (h: Holding) => (h.type === "mf" ? h.name.replace(/\s*-\s*(Direct|Regular) Plan.*$/i, "").replace(/\s+Fund$/i, " Fund") : h.name);

export default function Portfolio() {
  const { flash } = useLedger();
  const [items, setItems] = useState<Holding[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [tab, setTab] = useState<Tab>("all");
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await api.holdings()); setStatus("ready"); } catch { setStatus("error"); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const val = (h: Holding) => (h.price ?? h.avg) * h.qty;
  const inv = (h: Holding) => h.avg * h.qty;
  const shown = items.filter((h) => tab === "all" || h.type === tab).sort((a, b) => val(b) - val(a));
  const sum = (f: (h: Holding) => number, list = items) => list.reduce((t, h) => t + f(h), 0);
  const value = sum(val), invested = sum(inv), pnl = value - invested;
  const day = sum((h) => (h.price != null && h.prev != null ? (h.price - h.prev) * h.qty : 0));
  const stocksV = sum(val, items.filter((h) => h.type === "stock")), mfV = sum(val, items.filter((h) => h.type === "mf"));
  const stale = items.filter((h) => h.price == null).length;

  async function remove(h: Holding) {
    try { await api.removeHolding(h.id); setItems((xs) => xs.filter((x) => x.id !== h.id)); flash(`Removed ${shortName(h)}`); }
    catch (err) { flash((err as Error).message); }
  }
  async function saveEdit(h: Holding, qty: number, avg: number) {
    try { await api.updateHolding(h.id, { qty, avg }); setItems((xs) => xs.map((x) => (x.id === h.id ? { ...x, qty, avg } : x))); setEditing(null); flash("Saved"); }
    catch (err) { flash((err as Error).message); }
  }

  return (
    <>
      <Hero title="Portfolio" sub="Stocks, ETFs and mutual funds from Groww or any broker. Prices refresh from free public sources; stocks can lag by up to 15 minutes, fund NAVs update daily." accountsFilter={false}>
        <div className="kpis">
          <div className="kpi"><span>Current value</span><div className="big">{inr(value)}</div><small>Stocks {inr(stocksV)} · Funds {inr(mfV)}</small></div>
          <div className="kpi"><span>Invested</span><div className="big">{inr(invested)}</div><small>At your average cost</small></div>
          <div className="kpi"><span>Total returns</span><div className={"big " + (pnl >= 0 ? "pos" : "neg")}>{(pnl >= 0 ? "+" : "−") + inr(Math.abs(pnl))}</div><small>{pct(value, invested)}</small></div>
          <div className="kpi"><span>Today</span><div className={"big " + (day >= 0 ? "pos" : "neg")}>{(day >= 0 ? "+" : "−") + inr(Math.abs(day))}</div><small>{pct(value, value - day)} since last close</small></div>
        </div>
      </Hero>
      <main className="band">
        <div className="wrap grid g21">
          <section className="card">
            <div className="h2row">
              <div className="chips" role="group" aria-label="Show">
                {(["all", "stock", "mf"] as const).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === "all" ? "All" : t === "stock" ? "Stocks & ETFs" : "Mutual funds"}</button>)}
              </div>
              <button className="link" onClick={() => { setStatus("loading"); load(); }}>Refresh prices</button>
            </div>
            {status === "loading" && <p className="note" style={{ marginTop: 12 }}>Fetching latest prices…</p>}
            {status === "error" && <p className="err" style={{ marginTop: 12 }}>Could not load holdings. <button className="link" onClick={load}>Try again</button></p>}
            {stale > 0 && status === "ready" && <p className="note" style={{ marginTop: 8 }}>{stale} holding{stale > 1 ? "s" : ""} could not be priced right now and are shown at cost.</p>}
            <div className="tbl" role="table">
              <div className="tr th" role="row"><span>Holding</span><span>Qty</span><span>Avg</span><span>Price</span><span>Value</span><span>Returns</span><span /></div>
              {shown.length ? shown.map((h) => editing === h.id
                ? <EditRow key={h.id} h={h} onSave={saveEdit} onCancel={() => setEditing(null)} />
                : (
                  <div key={h.id} className="tr" role="row">
                    <span className="hname"><Logo name={shortName(h)} size={32} /><span>{shortName(h)}<small>{h.type === "mf" ? "Mutual fund" : h.code.replace(/\.(NS|BO)$/, "") + (h.code.endsWith(".BO") ? " · BSE" : " · NSE")}</small></span></span>
                    <span data-l="Qty">{qtyFmt(h.qty)}</span>
                    <span data-l="Avg">{inr(h.avg)}</span>
                    <span data-l="Price">{h.price != null ? (h.price < 1000 ? "₹" + h.price.toFixed(2) : inr(h.price)) : "—"}{h.price != null && h.prev != null && <small className={h.price >= h.prev ? "pos" : "neg"}>{pct(h.price, h.prev)}</small>}</span>
                    <span data-l="Value"><b>{inr(val(h))}</b></span>
                    <span data-l="Returns" className={val(h) >= inv(h) ? "pos" : "neg"}>{(val(h) >= inv(h) ? "+" : "−") + inr(Math.abs(val(h) - inv(h)))}<small>{pct(val(h), inv(h))}</small></span>
                    <span className="racts"><button className="link" onClick={() => setEditing(h.id)}>Edit</button><button className="x" aria-label={`Remove ${shortName(h)}`} onClick={() => remove(h)}>×</button></span>
                  </div>
                )) : status === "ready" && <p className="note" style={{ padding: "16px 0" }}>No holdings yet. Upload your Groww statement or add one on the right.</p>}
            </div>
          </section>
          <div className="grid stick" style={{ alignContent: "start" }}>
            <ImportCard onDone={load} />
            <AddCard onAdded={(xs) => setItems(xs)} />
          </div>
        </div>
      </main>
    </>
  );
}

function EditRow({ h, onSave, onCancel }: { h: Holding; onSave: (h: Holding, q: number, a: number) => void; onCancel: () => void }) {
  const [q, setQ] = useState(String(h.qty)), [a, setA] = useState(String(h.avg));
  return (
    <div className="tr edit" role="row">
      <span className="hname"><Logo name={h.name} size={32} /><span>{shortName(h)}</span></span>
      <span><input type="number" step="any" min="0" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Quantity" /></span>
      <span><input type="number" step="any" min="0" value={a} onChange={(e) => setA(e.target.value)} aria-label="Average cost" /></span>
      <span className="racts" style={{ gridColumn: "span 4" }}><button className="btn sm" onClick={() => onSave(h, parseFloat(q) || 0, parseFloat(a) || 0)} disabled={!(parseFloat(q) > 0)}>Save</button><button className="link" onClick={onCancel}>Cancel</button></span>
    </div>
  );
}

function ImportCard({ onDone }: { onDone: () => void }) {
  const { flash } = useLedger();
  const [rows, setRows] = useState<ParsedHolding[] | null>(null);
  const [file, setFile] = useState("");
  const [replace, setReplace] = useState(true);
  const [busy, setBusy] = useState(false);
  const [missed, setMissed] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);

  async function pick(f: File | undefined) {
    if (!f) return;
    setFile(f.name); setMissed([]);
    try {
      let raw: unknown[][];
      if (/\.csv$/i.test(f.name)) raw = parseCsv(await f.text());
      else {
        const { default: readXlsx } = await import("read-excel-file");
        raw = (await readXlsx(f)) as unknown[][];
      }
      const parsed = parseHoldingRows(raw);
      setRows(parsed);
      if (!parsed.length) flash("Couldn't find holdings in that file. It needs columns for the name and quantity.");
    } catch {
      setRows([]); flash("Couldn't read that file. Use the Excel (.xlsx) or CSV statement.");
    }
  }
  async function run() {
    if (!rows?.length) return;
    setBusy(true);
    try {
      const r = await api.importHoldings(rows, replace);
      setMissed(r.missed);
      flash(`Imported ${r.imported} holding${r.imported === 1 ? "" : "s"}` + (r.missed.length ? `, ${r.missed.length} not matched` : ""));
      setRows(null); setFile(""); if (input.current) input.current.value = "";
      onDone();
    } catch (err) { flash((err as Error).message); }
    setBusy(false);
  }
  const s = rows?.filter((r) => r.type === "stock").length || 0, m = rows?.filter((r) => r.type === "mf").length || 0;
  return (
    <section className="card">
      <div className="lrow"><Logo name="Groww" domain="groww.in" size={32} /><h2>Import from Groww</h2></div>
      <p className="note" style={{ marginTop: 8 }}>On Groww, go to Reports and download the holdings statement for Stocks and for Mutual Funds (Excel). Upload each here. Other brokers&apos; Excel or CSV statements work too.</p>
      <label className="drop">
        <input ref={input} type="file" accept=".xlsx,.csv" onChange={(e) => pick(e.target.files?.[0])} />
        <span>{file || "Choose a .xlsx or .csv file"}</span>
      </label>
      {rows && rows.length > 0 && (
        <>
          <p className="note">Found {s ? `${s} stock${s > 1 ? "s" : ""}` : ""}{s && m ? " and " : ""}{m ? `${m} fund${m > 1 ? "s" : ""}` : ""}: {rows.slice(0, 3).map((r) => r.name).join(", ")}{rows.length > 3 ? "…" : ""}</p>
          <label className="check"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace my current {s && !m ? "stocks" : m && !s ? "funds" : "holdings"} with this statement</label>
          <button className="btn" onClick={run} disabled={busy}>{busy ? "Matching prices…" : `Import ${rows.length} holding${rows.length > 1 ? "s" : ""}`}</button>
        </>
      )}
      {missed.length > 0 && <p className="err" style={{ marginTop: 8 }}>Not matched: {missed.join(", ")}. Add these by hand below.</p>}
    </section>
  );
}

function AddCard({ onAdded }: { onAdded: (xs: Holding[]) => void }) {
  const { flash } = useLedger();
  const [type, setType] = useState<"stock" | "mf">("stock");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ code: string; name: string; exchange?: string }[]>([]);
  const [pickd, setPickd] = useState<{ code: string; name: string } | null>(null);
  const [qty, setQty] = useState(""), [avg, setAvg] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function search(v: string) {
    setQ(v); setPickd(null);
    clearTimeout(timer.current);
    if (v.trim().length < 2) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      try { setResults(await api.lookup(type, v)); } catch (err) { flash((err as Error).message); }
    }, 350);
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!pickd || !(parseFloat(qty) > 0)) return;
    setBusy(true);
    try {
      onAdded(await api.addHolding({ type, code: pickd.code, name: pickd.name, qty: parseFloat(qty), avg: parseFloat(avg) || 0 }));
      flash(`Added ${pickd.name}`); setQ(""); setPickd(null); setQty(""); setAvg(""); setResults([]);
    } catch (err) { flash((err as Error).message); }
    setBusy(false);
  }
  return (
    <section className="card">
      <h2>Add a holding</h2>
      <form onSubmit={add} style={{ marginTop: 12 }}>
        <div className="seg" style={{ gridTemplateColumns: "1fr 1fr" }} role="group" aria-label="Type">
          <button type="button" aria-pressed={type === "stock"} onClick={() => { setType("stock"); setResults([]); setPickd(null); }}>Stock / ETF</button>
          <button type="button" aria-pressed={type === "mf"} onClick={() => { setType("mf"); setResults([]); setPickd(null); }}>Mutual fund</button>
        </div>
        <label className="bpick">{type === "stock" ? "Company, symbol or ISIN" : "Fund name"}
          <input value={pickd ? pickd.name : q} placeholder={type === "stock" ? "e.g. Reliance, INFY" : "e.g. Parag Parikh Flexi Cap Direct"} onChange={(e) => search(e.target.value)} autoComplete="off" />
          {!pickd && results.length > 0 && (
            <ul className="blist">{results.map((r) => (
              <li key={r.code}><button type="button" onClick={() => { setPickd(r); setResults([]); }}>
                <Logo name={r.name} size={24} /><span>{r.name}<small className="note" style={{ display: "block", margin: 0 }}>{r.exchange ? `${r.code.replace(/\.(NS|BO)$/, "")} · ${r.exchange}` : `Scheme ${r.code}`}</small></span>
              </button></li>
            ))}</ul>
          )}
        </label>
        <div className="row2">
          <label>{type === "mf" ? "Units" : "Quantity"}<input type="number" inputMode="decimal" step="any" min="0" required value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          <label>{type === "mf" ? "Average NAV (₹)" : "Average price (₹)"}<input type="number" inputMode="decimal" step="any" min="0" value={avg} onChange={(e) => setAvg(e.target.value)} /></label>
        </div>
        <button className="btn" disabled={busy || !pickd}>Add holding</button>
      </form>
    </section>
  );
}

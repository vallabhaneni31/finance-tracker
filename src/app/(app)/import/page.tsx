"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Hero from "@/components/Hero";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";
import { NeedsPassword, readStatement } from "@/components/readStatement";
import { accountTypeLabel, CATEGORIES, KINDS, type Kind } from "@/lib/constants";
import { inr } from "@/lib/finance";
import { categorize, cleanNote, detectMapping, extractTxns, headerOptions, importRefs, type ImportRow, type Mapping, type StatementTxn } from "@/lib/statement";

type Edit = { on?: boolean; key?: string; note?: string };
type Row = StatementTxn & { ref: string; key: string; note: string; on: boolean; dup: boolean; transfer: boolean };
const BLANK: Mapping = { header: 0, date: -1, desc: -1, debit: -1, credit: -1, amount: -1, type: -1 };
const KIND_HEAD: Record<Kind, string> = { exp: "Expense", inc: "Income", sav: "Saving", inv: "Investment" };

export default function ImportPage() {
  const { accounts, entries, defaultAccount, settings, reload, flash } = useLedger();
  const active = accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [raw, setRaw] = useState<unknown[][] | null>(null);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [manual, setManual] = useState(false);
  const [pw, setPw] = useState<"" | "ask" | "wrong">("");
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ imported: number; skipped: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const acct = accountId || defaultAccount;

  useEffect(() => { if (!accountId && defaultAccount) setAccountId(defaultAccount); }, [accountId, defaultAccount]);

  async function load(f: File, password?: string) {
    setFile(f); setDone(null); setEdits({}); setBusy(true);
    try {
      const rows = await readStatement(f, password);
      setPw("");
      setRaw(rows);
      const m = detectMapping(rows);
      setMapping(m); setManual(!m);
      if (m && !extractTxns(rows, m).length) flash("Found the columns but no transactions under them.");
    } catch (e) {
      if (e instanceof NeedsPassword) setPw(e.wrong ? "wrong" : "ask");
      else { setRaw(null); flash("Couldn't read that file. Try the CSV or Excel download from your bank."); }
    }
    setBusy(false);
  }
  function reset() {
    setFile(null); setRaw(null); setMapping(null); setManual(false); setPw(""); setEdits({});
    if (input.current) input.current.value = "";
  }

  const txns = useMemo(() => (raw && mapping && (mapping.date >= 0 && mapping.desc >= 0) ? extractTxns(raw, mapping) : []), [raw, mapping]);
  const rows: Row[] = useMemo(() => {
    const refs = importRefs(txns);
    // Already in this account: same date, amount and direction.
    const have = new Map<string, number>();
    for (const e of entries) if (e.accountId === acct) { const k = `${e.date}|${e.amt}|${e.kind === "inc" ? "cr" : "dr"}`; have.set(k, (have.get(k) || 0) + 1); }
    return txns.map((t, i) => {
      const g = categorize(t.desc, t.dir);
      const k = `${t.date}|${t.amt}|${t.dir}`;
      const dup = (have.get(k) || 0) > 0;
      if (dup) have.set(k, have.get(k)! - 1);
      const ed = edits[refs[i]] || {};
      return { ...t, ref: refs[i], key: ed.key ?? `${g.kind}|${g.cat}`, note: ed.note ?? cleanNote(t.desc), on: ed.on ?? !(dup || g.transfer), dup, transfer: !!g.transfer };
    });
  }, [txns, entries, acct, edits]);

  const picked = rows.filter((r) => r.on);
  const set = (ref: string, e: Edit) => setEdits((x) => ({ ...x, [ref]: { ...x[ref], ...e } }));
  const setAll = (on: boolean) => setEdits((x) => Object.fromEntries(rows.map((r) => [r.ref, { ...x[r.ref], on: on && !r.dup }])));
  const sum = (dir: "dr" | "cr") => picked.filter((r) => r.dir === dir).reduce((s, r) => s + r.amt, 0);

  async function run() {
    if (!picked.length) return;
    setBusy(true);
    try {
      const body: ImportRow[] = picked.map((r) => {
        const [kind, ...cat] = r.key.split("|");
        return { date: r.date, kind: kind as Kind, amt: r.amt, cat: cat.join("|"), note: r.note.slice(0, 120), ref: r.ref };
      });
      const res = await api.importStatement(acct, body);
      setDone(res);
      await reload();
      reset();
    } catch (e) { flash((e as Error).message); }
    setBusy(false);
  }

  const catOptions = (dir: "dr" | "cr") => (dir === "cr" ? (["inc"] as Kind[]) : KINDS.filter((k) => k !== "inc")).map((k) => (
    <optgroup key={k} label={KIND_HEAD[k]}>
      {[...new Set([...CATEGORIES[k], ...(settings.cats?.[k] || [])])].map((c) => <option key={c} value={`${k}|${c}`}>{c}</option>)}
    </optgroup>
  ));

  return (
    <>
      <Hero title="Import statement" sub="Upload a bank statement, check the rows, and add the ones you want." />
      <main className="band">
        <div className="wrap" style={{ display: "grid", gap: 16 }}>
          {done && (
            <section className="card done" role="status">
              <b>Imported {done.imported} {done.imported === 1 ? "entry" : "entries"}.</b>{" "}
              {done.skipped > 0 && <>{done.skipped} were already imported before and were skipped. </>}
              <Link className="link" href="/entries">See transactions</Link>
            </section>
          )}

          <section className="card">
            <div className="grid g11" style={{ gap: 14 }}>
              <label>Into account
                <select value={acct} onChange={(e) => setAccountId(e.target.value)}>
                  {active.map((a) => <option key={a.id} value={a.id}>{a.name} · {accountTypeLabel(a)}</option>)}
                </select>
              </label>
              <div className="lab">
                <span>Statement file</span>
                <label className="drop" style={{ margin: 0 }}>
                  <input ref={input} type="file" accept=".csv,.txt,.xlsx,.xls,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); }} />
                  {busy && !raw ? "Reading…" : file ? <><b>{file.name}</b> · choose another</> : <>Choose a <b>CSV, Excel or PDF</b> statement</>}
                </label>
              </div>
            </div>
            <p className="note" style={{ marginTop: 10 }}>
              Works with SBI, HDFC, ICICI, Axis, Kotak, Union Bank and most others. The file is read in your browser; only the rows you import are saved.
              Excel or CSV reads most reliably. Scanned PDFs (photos of paper) can&apos;t be read.
            </p>
            {pw && file && (
              <form className="pwrow" onSubmit={(e) => { e.preventDefault(); load(file, String(new FormData(e.currentTarget).get("pw"))); }}>
                <label>PDF password{pw === "wrong" && <span className="err"> · that didn&apos;t work</span>}
                  <input name="pw" type="password" autoComplete="off" autoFocus placeholder="Often your customer ID or date of birth" required />
                </label>
                <button className="btn sm" disabled={busy}>Open</button>
              </form>
            )}
          </section>

          {raw && manual && <ColumnPicker raw={raw} value={mapping ?? { ...BLANK, header: guessHeader(raw) }} onChange={setMapping} />}
          {raw && !manual && mapping && <p className="note">Columns found automatically. <button className="link" onClick={() => setManual(true)}>Pick columns yourself</button></p>}

          {rows.length > 0 && (
            <section className="card">
              <div className="rvhead">
                <div>
                  <h3 style={{ margin: 0 }}>{rows.length} transactions</h3>
                  <p className="note">
                    {rows.filter((r) => r.dup).length > 0 && <><span className="tag dup">{rows.filter((r) => r.dup).length} already in this account</span> </>}
                    {rows.filter((r) => r.transfer).length > 0 && <><span className="tag tr">{rows.filter((r) => r.transfer).length} look like transfers</span> </>}
                    {rows.some((r) => r.dup || r.transfer) && "These start unticked. "}Categories are guesses; change any before importing.
                  </p>
                </div>
                <div className="row"><button className="link" onClick={() => setAll(true)}>Tick all new</button><button className="link" onClick={() => setAll(false)}>Untick all</button></div>
              </div>
              <ul className="rv">
                {rows.map((r) => (
                  <li key={r.ref} className={r.on ? "" : "off"}>
                    <input type="checkbox" aria-label={`Import ${r.note}`} checked={r.on} onChange={(e) => set(r.ref, { on: e.target.checked })} />
                    <span className="rd">{new Date(r.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" })}</span>
                    <span className="rn">
                      <input value={r.note} maxLength={120} aria-label="Note" onChange={(e) => set(r.ref, { note: e.target.value })} />
                      <small title={r.desc}>{r.desc}{r.dup && <b className="tag dup">Already in</b>}{r.transfer && <b className="tag tr">Transfer?</b>}</small>
                    </span>
                    <select className="rc" aria-label="Category" value={r.key} onChange={(e) => set(r.ref, { key: e.target.value })}>{catOptions(r.dir)}</select>
                    <span className={`ra ${r.dir === "cr" ? "pos" : ""}`}>{r.dir === "cr" ? "+" : "−"}{inr(r.amt)}</span>
                  </li>
                ))}
              </ul>
              <div className="rvfoot">
                <p className="note">{picked.length} selected · in <b className="pos">{inr(sum("cr"))}</b> · out <b>{inr(sum("dr"))}</b>{picked.length > 2000 && <span className="err"> · import up to 2,000 at a time</span>}</p>
                <div className="row">
                  <button className="link" onClick={reset}>Cancel</button>
                  <button className="btn" disabled={busy || !picked.length || picked.length > 2000} onClick={run}>{busy ? "Importing…" : `Import ${picked.length} ${picked.length === 1 ? "entry" : "entries"}`}</button>
                </div>
              </div>
            </section>
          )}
          {!raw && !done && (
            <section className="card">
              <h3>Where to get the file</h3>
              <ul className="tips">
                <li><b>SBI</b>: YONO or onlinesbi, Account statement, download as Excel or PDF.</li>
                <li><b>HDFC</b>: NetBanking, Accounts, Download statement, pick XLS or Delimited.</li>
                <li><b>ICICI</b>: iMobile or internet banking, Statement, download XLS.</li>
                <li><b>Axis, Kotak, Union Bank</b>: Statement section, download Excel or CSV. PDF works too.</li>
              </ul>
              <p className="note">Credit card statements work the same way. Pick the card account above. Spends become expenses and payments to the card show as transfers.</p>
            </section>
          )}
        </div>
      </main>
    </>
  );
}

const guessHeader = (raw: unknown[][]) => Math.max(0, raw.findIndex((r) => r.filter((c) => String(c ?? "").trim()).length >= 3));

/** Fallback when the header isn't recognised: you say which row is the header and which columns hold what. */
function ColumnPicker({ raw, value, onChange }: { raw: unknown[][]; value: Mapping; onChange: (m: Mapping) => void }) {
  const cols = headerOptions(raw, value.header);
  const pick = (k: keyof Mapping, label: string, optional = false) => (
    <label>{label}
      <select value={value[k]} onChange={(e) => onChange({ ...value, [k]: +e.target.value })}>
        <option value={-1}>{optional ? "None" : "Pick a column"}</option>
        {cols.map((c) => <option key={c.i} value={c.i}>{c.label}</option>)}
      </select>
    </label>
  );
  const preview = raw.slice(value.header, value.header + 5);
  return (
    <section className="card">
      <h3>Which columns are which?</h3>
      <p className="note">We couldn&apos;t match this layout on our own. Pick the header row, then the columns. Use Debit and Credit if your bank has two money columns, or Amount if it has one.</p>
      <div className="grid g3" style={{ gap: 12, marginTop: 12 }}>
        <label>Header row
          <select value={value.header} onChange={(e) => onChange({ ...BLANK, header: +e.target.value })}>
            {raw.slice(0, 60).map((r, i) => <option key={i} value={i}>Row {i + 1}: {r.map((c) => String(c ?? "").trim()).filter(Boolean).join(" | ").slice(0, 60)}</option>)}
          </select>
        </label>
        {pick("date", "Date")}
        {pick("desc", "Description")}
        {pick("debit", "Debit / withdrawal", true)}
        {pick("credit", "Credit / deposit", true)}
        {pick("amount", "Amount (one column)", true)}
        {pick("type", "Dr / Cr column", true)}
      </div>
      <div className="pv"><table><tbody>{preview.map((r, i) => <tr key={i} className={i === 0 ? "h" : ""}>{r.slice(0, 10).map((c, j) => <td key={j}>{c instanceof Date ? c.toISOString().slice(0, 10) : String(c ?? "")}</td>)}</tr>)}</tbody></table></div>
    </section>
  );
}

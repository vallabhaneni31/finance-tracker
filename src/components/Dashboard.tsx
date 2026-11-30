"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EMERGENCY_MONTHS, KIND_LABEL } from "@/lib/constants";
import {
  avgSpend, emergencyFund, groupSum, inMonth, inr, inrShort, insights, isoDate, monthKey, monthName, monthShort, MONTHS, shiftMonth, totals,
} from "@/lib/finance";
import type { Entry, Settings } from "@/lib/types";
import { api } from "./api";
import BarList from "./BarList";
import CashFlowChart from "./CashFlowChart";
import EntryForm, { type FormValues } from "./EntryForm";

type Toast = { msg: string; undo?: Entry } | null;

export default function Dashboard() {
  const today = useMemo(() => new Date(), []);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<Settings>({ efStart: 0 });
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [month, setMonth] = useState(monthKey(today.getFullYear(), today.getMonth()));
  const [editing, setEditing] = useState<Entry | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [efInput, setEfInput] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const efTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(async () => {
    try {
      const [es, s] = await Promise.all([api.entries(), api.settings()]);
      setEntries(es); setSettings(s.settings); setEmail(s.email); setEfInput(s.settings.efStart ? String(s.settings.efStart) : "");
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  function flash(msg: string, undo?: Entry) {
    setToast({ msg, undo });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), undo ? 6000 : 2500);
  }

  async function save(v: FormValues): Promise<boolean> {
    try {
      if (editing) {
        const e = await api.update(editing.id, v);
        setEntries((es) => es.map((x) => (x.id === e.id ? e : x)));
        setEditing(null);
        flash(`Updated ${inr(e.amt)} ${KIND_LABEL[e.kind]}`);
      } else {
        const e = await api.create(v);
        setEntries((es) => [e, ...es]);
        flash(`Added ${inr(e.amt)} ${KIND_LABEL[e.kind]}`);
      }
      if (v.date.slice(0, 7) !== month) setMonth(v.date.slice(0, 7));
      return true;
    } catch (err) {
      flash((err as Error).message);
      return false;
    }
  }

  async function remove(e: Entry) {
    try {
      await api.remove(e.id);
      setEntries((es) => es.filter((x) => x.id !== e.id));
      if (editing?.id === e.id) setEditing(null);
      flash(`Deleted ${inr(e.amt)} ${e.cat}`, e);
    } catch (err) {
      flash((err as Error).message);
    }
  }

  async function undo() {
    const e = toast?.undo;
    setToast(null);
    if (!e) return;
    const back = await api.create({ kind: e.kind, amt: e.amt, date: e.date, cat: e.cat, note: e.note, client: e.client });
    setEntries((es) => [back, ...es]);
  }

  function onEfChange(val: string) {
    setEfInput(val);
    clearTimeout(efTimer.current);
    efTimer.current = setTimeout(async () => {
      const s = { efStart: Math.max(0, parseFloat(val) || 0) };
      setSettings(s);
      try { await api.saveSettings(s); } catch (err) { flash((err as Error).message); }
    }, 700);
  }

  async function sample(load: boolean) {
    try {
      if (load) await api.loadSample(); else await api.clearSample();
      setEntries(await api.entries());
    } catch (err) {
      flash((err as Error).message);
    }
  }

  async function logout() {
    await api.logout().catch(() => {});
    window.location.href = "/login";
  }

  // ---- derived figures ----
  const s = totals(entries, month), p = totals(entries, shiftMonth(month, -1));
  const left = s.inc - s.exp, rate = s.inc > 0 ? left / s.inc : null;
  const monthEntries = inMonth(entries, month).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const mon = monthShort(month);
  const vs = (a: number, b: number) => (b > 0 ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)}% vs last month` : "");
  const headline =
    status !== "ready" ? "Your money, month by month"
      : !monthEntries.length ? `Nothing logged for ${monthName(month)} yet`
      : s.inc === 0 ? `You spent ${inr(s.exp)} in ${mon} with no income logged`
      : left >= 0 ? `You kept ${Math.round((rate ?? 0) * 100)}% of what you earned in ${mon}`
      : `You spent ${inr(-left)} more than you earned in ${mon}`;
  const avg = avgSpend(entries, month), target = avg * EMERGENCY_MONTHS, have = emergencyFund(entries, settings, month);
  const invAll = groupSum(entries.filter((e) => e.kind === "inv"));
  const invTotal = invAll.reduce((a, r) => a + r[1], 0);
  const clientsThisMonth = groupSum(monthEntries.filter((e) => e.kind === "inc" && e.client), "client");
  const allClients = [...new Set(entries.filter((e) => e.client).map((e) => e.client))];
  const hasSample = entries.some((e) => e.sample);
  const notes = insights(entries, settings, month);
  const defaultDate = isoDate(today).slice(0, 7) === month ? isoDate(today) : month + "-01";

  return (
    <>
      <header className="band top">
        <div className="wrap">
          <div className="bar">
            <strong>Money ledger</strong>
            <span style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{email}</span>
              <button className="ghost" onClick={logout}>Sign out</button>
            </span>
          </div>
          <div className="head">
            <div>
              <h1>{headline}</h1>
              <p className="sub">Log income, spending, savings and investments. Everything is in rupees.</p>
            </div>
            <div className="mnav">
              <button className="ib" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
              <b>{monthName(month)}</b>
              <button className="ib" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
            </div>
          </div>
          <div className="kpis">
            {([
              ["Income", inr(s.inc), vs(s.inc, p.inc)],
              ["Spent", inr(s.exp), vs(s.exp, p.exp)],
              ["Left over", inr(left), rate === null ? "" : `${Math.round(rate * 100)}% savings rate`],
              ["Saved", inr(s.sav), "Into FD, goals, emergency"],
              ["Invested", inr(s.inv), "SIPs, stocks, PPF"],
            ] as const).map(([k, v, sub]) => (
              <div className="kpi" key={k}><span>{k}</span><div className="big">{v}</div><small>{sub || " "}</small></div>
            ))}
          </div>
          {status === "loading" && <p className="store">Loading your ledger…</p>}
          {status === "error" && <p className="store">Could not load your data. <button className="link" onClick={load}>Try again</button></p>}
        </div>
      </header>

      <main className="band">
        <div className="wrap">
          {hasSample && (
            <div className="banner"><span>You are looking at sample data so you can see how it works.</span><button className="link" onClick={() => sample(false)}>Clear sample data and start fresh</button></div>
          )}
          {status === "ready" && !entries.length && (
            <div className="banner"><span>Nothing logged yet. Add your first entry, or load six months of sample data to explore.</span><button className="link" onClick={() => sample(true)}>Load sample data</button></div>
          )}

          <div className="grid g21">
            <section>
              <h2>Cash flow, last six months</h2>
              <p className="note">Money in against money spent. The figure above each pair is what was left. Tap a month to open it.</p>
              <CashFlowChart entries={entries} month={month} onPick={setMonth} />
              <div className="legend">
                <span><i style={{ background: "var(--blue)" }} />Income</span>
                <span><i style={{ background: "var(--spend)" }} />Spent</span>
                <span><i style={{ background: "var(--acc)" }} />Selected month</span>
              </div>
            </section>
            <EntryForm editing={editing} defaultDate={defaultDate} clients={allClients} onSubmit={save} onCancel={() => setEditing(null)} />
          </div>

          <div className="grid g3 mt">
            <section className="card"><h3>Where it went</h3>
              <BarList rows={groupSum(monthEntries.filter((e) => e.kind === "exp"))} empty="No spending logged this month." />
            </section>
            <section className="card"><h3>Where it came from</h3>
              <BarList rows={groupSum(monthEntries.filter((e) => e.kind === "inc"))} empty="No income logged this month." />
              {clientsThisMonth.length > 0 && <p className="note">Clients: {clientsThisMonth.map(([c, v]) => `${c} ${inrShort(v)}`).join(", ")}</p>}
            </section>
            <section className="card"><h3>Emergency fund</h3>
              <p className="note">Target is six months of your average spending.</p>
              <div className="meter"><i style={{ width: `${target ? Math.min(100, (have / target) * 100) : 0}%` }} /></div>
              <div className="efnums"><div>Have<b>{inr(have)}</b></div><div style={{ textAlign: "right" }}>Target<b>{target ? inr(target) : "—"}</b></div></div>
              <p className="note">
                {avg ? `That covers ${(have / avg).toFixed(1)} months at your recent spend of ${inr(avg)} a month.` + (have < target ? ` ${inr(target - have)} to go.` : " Target reached.") : "Log a month of spending to set a target."}
              </p>
              <label style={{ marginTop: 12 }}>Emergency money you already had before you started logging (₹)
                <input type="number" inputMode="decimal" min="0" step="any" placeholder="0" value={efInput} onChange={(e) => onEfChange(e.target.value)} />
              </label>
            </section>
          </div>

          <div className="grid g11 mt">
            <section><h2>What stands out</h2>
              <ul className="ins">
                {notes.length ? notes.map((n) => (
                  <li key={n.title} className={n.tone}><b>{n.title}</b><span>{n.body}</span></li>
                )) : <li><b>Insights appear as you log.</b><span>Add income and a few expenses for this month.</span></li>}
              </ul>
            </section>
            <section><h2>Investments</h2>
              {invTotal > 0 && <p className="note">Put in {inr(s.inv)} this month, {inr(invTotal)} in total since you started logging. These are amounts invested, not current value.</p>}
              <div style={{ marginTop: 14 }}><BarList rows={invAll} empty="No investments logged yet. Add SIPs, stocks or PPF with the Invest tab." /></div>
            </section>
          </div>

          <section style={{ marginTop: 36 }}>
            <h2>Entries in {monthName(month)}</h2>
            <p className="note">Tap an entry to edit it.</p>
            <ul className="log">
              {monthEntries.length ? monthEntries.map((e) => (
                <li key={e.id} className={editing?.id === e.id ? "edit" : ""} onClick={() => { setEditing(e); document.getElementById("entry-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}>
                  <span className="d">{e.date.slice(8)} {MONTHS[+e.date.slice(5, 7) - 1]}</span>
                  <span className="t">{e.cat}{e.client ? ` · ${e.client}` : ""}<small>{e.note || KIND_LABEL[e.kind]}</small></span>
                  <span className={"a " + e.kind}>{(e.kind === "inc" ? "+" : e.kind === "exp" ? "−" : "") + inr(e.amt)}</span>
                  <button className="x" aria-label="Delete" onClick={(ev) => { ev.stopPropagation(); remove(e); }}>×</button>
                </li>
              )) : <li style={{ display: "block", color: "var(--mute)", cursor: "default" }}>No entries this month.</li>}
            </ul>
          </section>
        </div>
      </main>

      {toast && (
        <div className="toast" role="status"><span>{toast.msg}</span>{toast.undo && <button onClick={undo}>Undo</button>}</div>
      )}
    </>
  );
}

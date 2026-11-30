"use client";
import { useState } from "react";
import { KIND_LABEL, KINDS, type Kind } from "@/lib/constants";
import { inMonth, inr, isoDate, monthName, totals } from "@/lib/finance";
import type { Entry } from "@/lib/types";
import EntryForm, { type FormValues } from "@/components/EntryForm";
import EntryList from "@/components/EntryList";
import Hero from "@/components/Hero";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";

const FILTER: Record<Kind, string> = { exp: "Spent", inc: "Income", sav: "Saved", inv: "Invested" };

export default function Entries() {
  const { visible: entries, setEntries, month, setMonth, flash, accounts, defaultAccount } = useLedger();
  const [editing, setEditing] = useState<Entry | null>(null);
  const [filter, setFilter] = useState<Kind | "all">("all");
  const [q, setQ] = useState("");

  const t = totals(entries, month);
  const needle = q.trim().toLowerCase();
  const list = inMonth(entries, month)
    .filter((e) => filter === "all" || e.kind === filter)
    .filter((e) => !needle || `${e.cat} ${e.note} ${e.client}`.toLowerCase().includes(needle))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const today = isoDate(new Date());
  const defaultDate = today.slice(0, 7) === month ? today : month + "-01";
  const clients = [...new Set(entries.filter((e) => e.client).map((e) => e.client))];

  async function save(v: FormValues): Promise<boolean> {
    try {
      if (editing) {
        const e = await api.update(editing.id, v);
        setEntries((es) => es.map((x) => (x.id === e.id ? { ...e, recurring: x.recurring } : x)));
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
      flash(`Deleted ${inr(e.amt)} ${e.cat}`, async () => {
        const back = await api.create({ kind: e.kind, amt: e.amt, date: e.date, cat: e.cat, note: e.note, client: e.client, accountId: e.accountId });
        setEntries((es) => [back, ...es]);
      });
    } catch (err) {
      flash((err as Error).message);
    }
  }

  return (
    <>
      <Hero title="Transactions" sub={`Everything logged in ${monthName(month)}. Tap an entry to edit it.`} months>
        <div className="kpis">
          {KINDS.map((k) => <div className="kpi" key={k}><span>{FILTER[k]}</span><div className="big">{inr(t[k])}</div></div>)}
        </div>
      </Hero>
      <main className="band">
        <div className="wrap grid g21 rev">
          <section className="card">
            <div className="tools">
              <div className="chips" role="group" aria-label="Show">
                {(["all", ...KINDS] as const).map((k) => (
                  <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{k === "all" ? "All" : FILTER[k]}</button>
                ))}
              </div>
              <input type="search" placeholder="Search category, note or client" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search entries" />
            </div>
            <EntryList
              entries={list}
              editingId={editing?.id}
              onEdit={(e) => { setEditing(e); document.getElementById("entry-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}
              onDelete={remove}
              empty={needle || filter !== "all" ? "Nothing matches." : "No entries this month."}
            />
          </section>
          <div className="stick">
            <EntryForm editing={editing} defaultDate={defaultDate} clients={clients} accounts={accounts} defaultAccount={defaultAccount} onSubmit={save} onCancel={() => setEditing(null)} />
            {editing?.recurring && <p className="note" style={{ marginTop: 8 }}>This entry was posted by a recurring rule. Changing it here only changes this month.</p>}
          </div>
        </div>
      </main>
    </>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { CAT_LABEL, CATEGORIES, KIND_LABEL, KINDS, type Kind } from "@/lib/constants";
import type { Account, Entry } from "@/lib/types";
import CategorySelect from "./CategorySelect";
import { useLedger } from "./Ledger";

export type FormValues = { kind: Kind; amt: number; date: string; cat: string; note: string; client: string; accountId: string };

const TAB: Record<Kind, string> = { exp: "Expense", inc: "Income", sav: "Saving", inv: "Invest" };

export default function EntryForm({ editing, defaultDate, clients, accounts, defaultAccount, onSubmit, onCancel }: {
  editing: Entry | null;
  accounts: Account[];
  defaultAccount: string;
  defaultDate: string;
  clients: string[];
  onSubmit: (v: FormValues) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<Kind>("exp");
  const [amt, setAmt] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [cat, setCat] = useState(CATEGORIES.exp[0]);
  const [note, setNote] = useState("");
  const [client, setClient] = useState("");
  const [accountId, setAccountId] = useState(defaultAccount);
  const [busy, setBusy] = useState(false);
  const amtRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setKind(editing.kind); setAmt(String(editing.amt)); setDate(editing.date); setCat(editing.cat); setNote(editing.note); setClient(editing.client);
      setAccountId(editing.accountId || defaultAccount);
      amtRef.current?.focus();
    } else {
      setAmt(""); setNote(""); setClient(""); setDate(defaultDate); setAccountId(defaultAccount);
    }
  }, [editing, defaultDate, defaultAccount]);

  const { settings } = useLedger();
  function pickKind(k: Kind) {
    setKind(k);
    if (!CATEGORIES[k].includes(cat) && !(settings.cats?.[k] || []).includes(cat)) setCat(CATEGORIES[k][0]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseFloat(amt);
    if (!(n > 0)) return;
    setBusy(true);
    const ok = await onSubmit({ kind, amt: n, date, cat, note, client: kind === "inc" ? client : "", accountId });
    setBusy(false);
    if (ok && !editing) { setAmt(""); setNote(""); setClient(""); amtRef.current?.focus(); }
  }

  return (
    <section className="card tint" id="entry-form">
      <h2>{editing ? "Edit entry" : "Add an entry"}</h2>
      <form onSubmit={submit} style={{ marginTop: 14 }}>
        <div className="seg" role="group" aria-label="Entry type">
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}>{TAB[k]}</button>
          ))}
        </div>
        <div className="row2">
          <label>Amount (₹)<input ref={amtRef} type="number" inputMode="decimal" min="1" step="any" required placeholder="2500" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
          <label>Date<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        <div className="row2">
          <CategorySelect kind={kind} label={CAT_LABEL[kind]} value={cat} onChange={setCat} />
          <label>{kind === "inc" ? "Paid into" : "Paid from"}
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.filter((a) => !a.archived || a.id === accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        </div>
        {kind === "inc" && (
          <label>Client
            <input type="text" placeholder="e.g. Acme Studio" autoComplete="off" list="clients" maxLength={60} value={client} onChange={(e) => setClient(e.target.value)} />
            <datalist id="clients">{clients.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
        )}
        <label>Note<input type="text" placeholder="Optional" autoComplete="off" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <button className="btn" disabled={busy}>{(editing ? "Update " : "Add ") + KIND_LABEL[kind]}</button>
        {editing && <button className="link" type="button" onClick={onCancel}>Cancel editing</button>}
      </form>
    </section>
  );
}

"use client";
import { useEffect, useState } from "react";
import { ACCOUNT_TYPE_LABEL, ACCOUNT_TYPES, OWED_TYPES, type AccountType } from "@/lib/constants";
import { isoDate } from "@/lib/finance";
import type { Account } from "@/lib/types";
import BankPicker from "./BankPicker";

export type AccountValues = { name: string; bank: string; type: AccountType; custom: string; opening: number; archived: boolean };

export function AccountForm({ editing, onSubmit, onCancel }: {
  editing: Account | null;
  onSubmit: (v: AccountValues) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [bank, setBank] = useState("");
  const [type, setType] = useState<AccountType>("savings");
  const [custom, setCustom] = useState("");
  const [opening, setOpening] = useState("");
  const [owed, setOwed] = useState(false);
  const [busy, setBusy] = useState(false);
  const card = OWED_TYPES.includes(type);

  useEffect(() => {
    if (editing) {
      setName(editing.name); setBank(editing.bank); setType(editing.type); setCustom(editing.custom || "");
      setOpening(editing.opening ? String(Math.abs(editing.opening)) : ""); setOwed(editing.opening < 0);
    } else { setName(""); setBank(""); setType("savings"); setCustom(""); setOpening(""); setOwed(false); }
  }, [editing]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Math.abs(parseFloat(opening) || 0);
    // A card balance is money owed, so it is stored as negative.
    const signed = card || owed ? -n : n;
    setBusy(true);
    const ok = await onSubmit({ name, bank, type, custom: type === "other" ? custom : "", opening: signed, archived: editing?.archived ?? false });
    setBusy(false);
    if (ok && !editing) { setName(""); setBank(""); setOpening(""); setOwed(false); }
  }

  return (
    <section className="card" id="account-form">
      <h2>{editing ? "Edit account" : "Add an account"}</h2>
      <form onSubmit={submit} style={{ marginTop: 14 }}>
        <label>Type
          <select value={type} onChange={(e) => setType(e.target.value as AccountType)}>
            {ACCOUNT_TYPES.filter((t) => t !== "other").map((t) => <option key={t} value={t}>{ACCOUNT_TYPE_LABEL[t]}</option>)}
            <option value="other">+ Add your own…</option>
          </select>
        </label>
        {type === "other" && <label>Your type<input required maxLength={30} placeholder="e.g. PPF, Chit fund, Forex card" value={custom} onChange={(e) => setCustom(e.target.value)} /></label>}
        {type !== "cash" && <BankPicker value={bank} onChange={setBank} />}
        <label>Name<input required maxLength={40} placeholder={bank ? `e.g. ${bank.split(" ")[0]} ${type === "credit" ? "card" : type === "loan" ? "home loan" : type === "demat" ? "demat" : type === "deposit" ? "FD" : type}` : "e.g. HDFC salary"} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>{card ? (type === "loan" ? "Loan amount outstanding (₹)" : "Amount owed when you started tracking (₹)") : "Balance when you started tracking (₹)"}
          <input type="number" inputMode="decimal" min="0" step="any" placeholder="0" value={opening} onChange={(e) => setOpening(e.target.value)} />
        </label>
        {!card && ["salary", "savings", "current", "other"].includes(type) && (
          <label className="check"><input type="checkbox" checked={owed} onChange={(e) => setOwed(e.target.checked)} /> This account was overdrawn (negative balance)</label>
        )}
        <button className="btn" disabled={busy}>{editing ? "Save account" : "Add account"}</button>
        {editing && <button className="link" type="button" onClick={onCancel}>Cancel editing</button>}
      </form>
    </section>
  );
}

export function TransferForm({ accounts, onSubmit }: {
  accounts: Account[];
  onSubmit: (v: { from: string; to: string; amt: number; date: string; note: string }) => Promise<boolean>;
}) {
  const active = accounts.filter((a) => !a.archived);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amt, setAmt] = useState("");
  const [date, setDate] = useState(isoDate(new Date()));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!active.some((a) => a.id === from)) setFrom(active[0]?.id || "");
    if (!active.some((a) => a.id === to)) setTo(active[1]?.id || "");
  }, [accounts]); // eslint-disable-line react-hooks/exhaustive-deps

  if (active.length < 2) {
    return <section className="card"><h2>Move money</h2><p className="note">Add a second account to record transfers, card bill payments or cash withdrawals.</p></section>;
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseFloat(amt);
    if (!(n > 0) || from === to) return;
    setBusy(true);
    const ok = await onSubmit({ from, to, amt: n, date, note });
    setBusy(false);
    if (ok) { setAmt(""); setNote(""); }
  }
  return (
    <section className="card">
      <h2>Move money</h2>
      <p className="note">Transfers, card bill payments and ATM withdrawals. They change balances but are not income or spending.</p>
      <form onSubmit={submit} style={{ marginTop: 14 }}>
        <div className="row2">
          <label>From<select value={from} onChange={(e) => setFrom(e.target.value)}>{active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>To<select value={to} onChange={(e) => setTo(e.target.value)}>{active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        </div>
        <div className="row2">
          <label>Amount (₹)<input type="number" inputMode="decimal" min="1" step="any" required placeholder="5000" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
          <label>Date<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        <label>Note<input maxLength={120} placeholder="e.g. Credit card bill" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {from === to && <p className="err">Pick two different accounts.</p>}
        <button className="btn" disabled={busy || from === to}>Record transfer</button>
      </form>
    </section>
  );
}

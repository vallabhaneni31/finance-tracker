"use client";
import { useEffect, useState } from "react";
import { CAT_LABEL, CATEGORIES, KINDS, type Kind } from "@/lib/constants";
import { monthName } from "@/lib/finance";
import { dueOccurrences, todayIST } from "@/lib/recurring";
import type { Account, Rule } from "@/lib/types";
import type { NewRule } from "./api";
import CategorySelect from "./CategorySelect";
import Logo from "./Logo";
import { SUBSCRIPTIONS } from "@/lib/brands";
import { useLedger } from "./Ledger";

const TAB: Record<Kind, string> = { exp: "Expense", inc: "Income", sav: "Saving", inv: "Invest" };
const ord = (n: number) => n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");
export const dayLabel = (d: number) => (d >= 29 ? `${ord(d)} (or last day)` : ord(d));

export default function RuleForm({ editing, clients, accounts, defaultAccount, onSubmit, onCancel }: {
  editing: Rule | null;
  accounts: Account[];
  defaultAccount: string;
  clients: string[];
  onSubmit: (r: NewRule) => Promise<boolean>;
  onCancel: () => void;
}) {
  const today = todayIST();
  const [kind, setKind] = useState<Kind>("exp");
  const [amt, setAmt] = useState("");
  const [cat, setCat] = useState(CATEGORIES.exp[0]);
  const [note, setNote] = useState("");
  const [client, setClient] = useState("");
  const [day, setDay] = useState(+today.slice(8));
  const [start, setStart] = useState(today.slice(0, 7));
  const [end, setEnd] = useState("");
  const [accountId, setAccountId] = useState(defaultAccount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (editing) {
      setKind(editing.kind); setAmt(String(editing.amt)); setCat(editing.cat); setNote(editing.note); setClient(editing.client);
      setDay(editing.day); setStart(editing.start); setEnd(editing.end); setAccountId(editing.accountId || defaultAccount);
    } else {
      setAmt(""); setNote(""); setClient(""); setDay(+today.slice(8)); setStart(today.slice(0, 7)); setEnd(""); setAccountId(defaultAccount);
    }
  }, [editing, defaultAccount]); // eslint-disable-line react-hooks/exhaustive-deps

  const { settings } = useLedger();
  function pickKind(k: Kind) {
    setKind(k);
    if (!CATEGORIES[k].includes(cat) && !(settings.cats?.[k] || []).includes(cat)) setCat(CATEGORIES[k][0]);
  }

  // Preview what saving will post right away, so backfills are never a surprise.
  const valid = /^\d{4}-\d{2}$/.test(start) && (!end || (/^\d{4}-\d{2}$/.test(end) && end >= start));
  const due = valid ? dueOccurrences({ day, start, end, lastPosted: editing?.lastPosted || "" }, today) : [];
  const preview = !valid ? "Check the months."
    : due.length === 0 ? "Nothing is due yet; it posts on the day."
    : due.length === 1 ? `Saving adds the ${monthName(due[0].period)} entry now.`
    : `Saving adds ${due.length} entries now, ${monthName(due[0].period)} to ${monthName(due[due.length - 1].period)}.`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseFloat(amt);
    if (!(n > 0) || !valid) return;
    setBusy(true);
    const ok = await onSubmit({ kind, amt: n, cat, note, client: kind === "inc" ? client : "", accountId, day, start, end, active: editing?.active ?? true });
    setBusy(false);
    if (ok && !editing) { setAmt(""); setNote(""); setClient(""); }
  }

  return (
    <section className="card tint" id="rule-form">
      <h2>{editing ? "Edit recurring entry" : "Add a recurring entry"}</h2>
      {!editing && (
        <div className="presets">
          <span className="note">Quick pick a subscription or bill:</span>
          <div className="pgrid">
            {SUBSCRIPTIONS.map((s) => (
              <button key={s.name} type="button" className={"preset" + (note === s.name ? " on" : "")} onClick={() => { setKind("exp"); setCat(s.cat); setNote(s.name); }}>
                <Logo name={s.name} domain={s.domain} size={26} /><span>{s.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <form onSubmit={submit} style={{ marginTop: 14 }}>
        <div className="seg" role="group" aria-label="Entry type">
          {KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}>{TAB[k]}</button>)}
        </div>
        <div className="row2">
          <label>Amount (₹)<input type="number" inputMode="decimal" min="1" step="any" required placeholder="15000" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
          <CategorySelect kind={kind} label={CAT_LABEL[kind]} value={cat} onChange={setCat} />
        </div>
        {kind === "inc" && (
          <label>Client
            <input type="text" placeholder="e.g. Retainer client" autoComplete="off" list="rule-clients" maxLength={60} value={client} onChange={(e) => setClient(e.target.value)} />
            <datalist id="rule-clients">{clients.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
        )}
        <label>Note<input type="text" placeholder="e.g. Flat rent, Nifty 50 SIP, Netflix" autoComplete="off" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <div className="row2">
          <label>Day of the month
            <select value={day} onChange={(e) => setDay(+e.target.value)}>
              {[...Array(31)].map((_, i) => <option key={i + 1} value={i + 1}>{dayLabel(i + 1)}</option>)}
            </select>
          </label>
          <label>{kind === "inc" ? "Paid into" : "Paid from"}
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.filter((a) => !a.archived || a.id === accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        </div>
        <div className="row2">
          <label>First month<input type="month" required placeholder="YYYY-MM" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label>Last month (optional)<input type="month" placeholder="YYYY-MM" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
        <p className="note">{preview}</p>
        <button className="btn" disabled={busy || !valid}>{editing ? "Save changes" : "Add recurring entry"}</button>
        {editing && <button className="link" type="button" onClick={onCancel}>Cancel editing</button>}
      </form>
    </section>
  );
}

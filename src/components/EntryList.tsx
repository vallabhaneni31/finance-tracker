"use client";
import { KIND_LABEL } from "@/lib/constants";
import { inr, MONTHS } from "@/lib/finance";
import type { Entry } from "@/lib/types";
import { useLedger } from "./Ledger";
import Logo from "./Logo";

export default function EntryList({ entries, editingId, onEdit, onDelete, empty = "No entries." }: {
  entries: Entry[];
  editingId?: string;
  onEdit?: (e: Entry) => void;
  onDelete?: (e: Entry) => void;
  empty?: string;
}) {
  const { accounts } = useLedger();
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  const showAcc = accounts.length > 1;
  return (
    <ul className="log">
      {entries.length ? entries.map((e) => (
        <li key={e.id} className={(editingId === e.id ? "edit " : "") + (onEdit ? "" : "ro")} onClick={onEdit ? () => onEdit(e) : undefined}>
          <span className="d">{e.date.slice(8)} {MONTHS[+e.date.slice(5, 7) - 1]}</span>
          <Logo name={e.client || e.note || e.cat} hint={e.cat} size={32} />
          <span className="t">{e.cat}{e.client ? ` · ${e.client}` : ""}{e.recurring && <em className="tag" title="Posted by a recurring entry">Recurring</em>}<small>{[e.note || KIND_LABEL[e.kind], showAcc && e.accountId ? names.get(e.accountId) : ""].filter(Boolean).join(" · ")}</small></span>
          <span className={"a " + e.kind}>{(e.kind === "inc" ? "+" : e.kind === "exp" ? "−" : "") + inr(e.amt)}</span>
          {onDelete ? <button className="x" aria-label="Delete" onClick={(ev) => { ev.stopPropagation(); onDelete(e); }}>×</button> : <span />}
        </li>
      )) : <li className="empty">{empty}</li>}
    </ul>
  );
}

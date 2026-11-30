"use client";
import { monthName, shiftMonth } from "@/lib/finance";
import { useLedger } from "./Ledger";

/** Page header: title, description, optional month switcher, then KPI cards or other content. */
export default function Hero({ title, sub, months, accountsFilter = months, children }: { title: string; sub?: string; months?: boolean; accountsFilter?: boolean; children?: React.ReactNode }) {
  const { month, setMonth, status, reload, accounts, accountFilter, setAccountFilter } = useLedger();
  const showAccounts = accountsFilter && accounts.length > 1;
  return (
    <header className="phead">
      <div className="ptop">
        <div className="ptitle">
          <h1>{title}</h1>
          {sub && <p className="sub">{sub}</p>}
        </div>
        <div className="pacts">
        {showAccounts && (
          <select className="afilter" aria-label="Account" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
            <option value="">All accounts</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.archived ? " (archived)" : ""}</option>)}
          </select>
        )}
        {months && (
          <div className="mswitch" role="group" aria-label="Month">
            <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
            <b>{monthName(month)}</b>
            <button aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
          </div>
        )}
        </div>
      </div>
      {status === "loading" && <p className="store">Loading your ledger…</p>}
      {status === "error" && <p className="store err">Could not load your data. <button className="link" onClick={reload}>Try again</button></p>}
      {children}
    </header>
  );
}

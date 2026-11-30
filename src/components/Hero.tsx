"use client";
import { monthName, shiftMonth } from "@/lib/finance";
import { useLedger } from "./Ledger";

/** The sky band at the top of each page. `months` adds the month switcher. */
export default function Hero({ title, sub, months, children }: { title: string; sub?: string; months?: boolean; children?: React.ReactNode }) {
  const { month, setMonth, status, reload } = useLedger();
  return (
    <header className="band top">
      <div className="wrap">
        <div className="head">
          <div>
            <h1>{title}</h1>
            {sub && <p className="sub">{sub}</p>}
          </div>
          {months && (
            <div className="mnav">
              <button className="ib" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
              <b>{monthName(month)}</b>
              <button className="ib" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
            </div>
          )}
        </div>
        {children}
        {status === "loading" && <p className="store">Loading your ledger…</p>}
        {status === "error" && <p className="store">Could not load your data. <button className="link onsky" onClick={reload}>Try again</button></p>}
      </div>
    </header>
  );
}

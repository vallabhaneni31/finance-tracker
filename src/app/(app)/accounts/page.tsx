"use client";
import Link from "next/link";
import { useState } from "react";
import { accountTypeLabel, BANK_TYPES, OWED_TYPES } from "@/lib/constants";
import { accountBalances, inMonth, inr, isoDate, MONTHS } from "@/lib/finance";
import type { Account } from "@/lib/types";
import Hero from "@/components/Hero";
import Logo from "@/components/Logo";
import { useLedger } from "@/components/Ledger";
import { AccountForm, TransferForm, type AccountValues } from "@/components/AccountForms";
import { api } from "@/components/api";

export default function Accounts() {
  const { accounts, setAccounts, entries, transfers, setTransfers, setAccountFilter, month, flash } = useLedger();
  const [editing, setEditing] = useState<Account | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const today = isoDate(new Date());
  const bal = accountBalances(accounts, entries, transfers, today);
  const active = accounts.filter((a) => !a.archived);
  const sum = (f: (a: Account) => boolean) => active.filter(f).reduce((t, a) => t + (bal.get(a.id) || 0), 0);
  const total = sum(() => true), banks = sum((a) => BANK_TYPES.includes(a.type));
  const cards = sum((a) => OWED_TYPES.includes(a.type)), cash = sum((a) => a.type === "cash" || a.type === "wallet");
  const name = new Map(accounts.map((a) => [a.id, a.name]));
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const monthFlow = (id: string) => {
    const es = inMonth(entries, month).filter((e) => e.accountId === id);
    const tin = transfers.filter((t) => t.to === id && t.date.startsWith(month)).reduce((s, t) => s + t.amt, 0);
    const tout = transfers.filter((t) => t.from === id && t.date.startsWith(month)).reduce((s, t) => s + t.amt, 0);
    return { inn: es.filter((e) => e.kind === "inc").reduce((s, e) => s + e.amt, 0) + tin, out: es.filter((e) => e.kind !== "inc").reduce((s, e) => s + e.amt, 0) + tout };
  };
  const shown = showArchived ? accounts : active;

  async function save(v: AccountValues): Promise<boolean> {
    try {
      const a = editing ? await api.updateAccount(editing.id, v) : await api.createAccount(v);
      setAccounts((as) => (editing ? as.map((x) => (x.id === a.id ? a : x)) : [...as, a]));
      setEditing(null);
      flash(editing ? "Account saved" : `Added ${a.name}`);
      return true;
    } catch (err) { flash((err as Error).message); return false; }
  }
  async function archive(a: Account) {
    try {
      const { id, createdAt, ...rest } = a; void createdAt;
      const u = await api.updateAccount(id, { ...rest, custom: rest.custom || "", archived: !a.archived });
      setAccounts((as) => as.map((x) => (x.id === u.id ? u : x)));
      flash(a.archived ? `${a.name} restored` : `${a.name} archived. Its history stays in your reports.`);
    } catch (err) { flash((err as Error).message); }
  }
  async function remove(a: Account) {
    try {
      await api.removeAccount(a.id);
      setAccounts((as) => as.filter((x) => x.id !== a.id));
      if (editing?.id === a.id) setEditing(null);
      flash(`Deleted ${a.name}`);
    } catch (err) { flash((err as Error).message); }
  }
  async function transfer(v: { from: string; to: string; amt: number; date: string; note: string }) {
    try {
      const t = await api.createTransfer(v);
      setTransfers((ts) => [t, ...ts]);
      flash(`Moved ${inr(t.amt)} to ${name.get(t.to)}`);
      return true;
    } catch (err) { flash((err as Error).message); return false; }
  }
  async function removeTransfer(id: string) {
    try { await api.removeTransfer(id); setTransfers((ts) => ts.filter((t) => t.id !== id)); flash("Transfer deleted"); }
    catch (err) { flash((err as Error).message); }
  }

  return (
    <>
      <Hero title="Accounts" sub="Every bank account, card, cash and wallet in one place. Balances are as of today." accountsFilter={false}>
        <div className="kpis">
          <div className="kpi"><span>Net worth</span><div className={"big" + (total < 0 ? " neg" : "")}>{inr(total)}</div><small>What you have minus cards and loans, across {active.length} {active.length === 1 ? "account" : "accounts"}</small></div>
          <div className="kpi"><span>In banks</span><div className="big">{inr(banks)}</div><small>Salary, savings and current</small></div>
          <div className="kpi"><span>Cards & loans</span><div className="big">{inr(Math.max(0, -cards))}</div><small>{cards > 0 ? `${inr(cards)} credit balance` : "Owed on cards and loans"}</small></div>
          <div className="kpi"><span>Cash & wallets</span><div className="big">{inr(cash)}</div><small>Cash, Paytm, UPI lite</small></div>
        </div>
      </Hero>
      <main className="band">
        <div className="wrap grid g21">
          <div>
            <div className="accts">
              {shown.map((a) => {
                const b = bal.get(a.id) || 0, f = monthFlow(a.id), owed = OWED_TYPES.includes(a.type);
                return (
                  <section key={a.id} className={"card acct" + (a.archived ? " off" : "") + (editing?.id === a.id ? " edit" : "")}>
                    <div className="ahead">
                      <span className={"atype t-" + a.type}>{accountTypeLabel(a)}</span>
                      {a.archived && <span className="atype">Archived</span>}
                    </div>
                    <div className="lrow" style={{ margin: "10px 0" }}>
                      <Logo name={a.bank || a.name} hint={a.name} size={40} />
                      <div><h3 style={{ margin: 0 }}>{a.name}</h3>{a.bank && <p className="note" style={{ margin: 0 }}>{a.bank}</p>}</div>
                    </div>
                    <div className={"abal" + (b < 0 ? " neg" : "")}>{owed && b <= 0 ? inr(-b) : inr(b)}</div>
                    <p className="note">{owed ? (b <= 0 ? (a.type === "loan" ? "Outstanding" : "Owed on this card") : "Credit balance") : b < 0 ? "Overdrawn" : "Balance"} · {MONTHS[+month.slice(5) - 1]}: +{inr(f.inn)} / −{inr(f.out)}</p>
                    <div className="acts" style={{ marginTop: 10 }}>
                      <Link className="link" href="/entries" onClick={() => setAccountFilter(a.id)}>Transactions</Link>
                      <button className="link" onClick={() => { setEditing(a); document.getElementById("account-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}>Edit</button>
                      <button className="link" onClick={() => archive(a)}>{a.archived ? "Restore" : "Archive"}</button>
                      <button className="link danger" onClick={() => remove(a)}>Delete</button>
                    </div>
                  </section>
                );
              })}
            </div>
            {accounts.some((a) => a.archived) && (
              <button className="link" style={{ marginTop: 12 }} onClick={() => setShowArchived(!showArchived)}>{showArchived ? "Hide archived accounts" : "Show archived accounts"}</button>
            )}
            <section className="card mt">
              <h2>Transfers</h2>
              <ul className="log">
                {transfers.length ? transfers.slice(0, 50).map((t) => (
                  <li key={t.id} className="ro">
                    <span className="d">{t.date.slice(8)} {MONTHS[+t.date.slice(5, 7) - 1]}</span>
                    <Logo name={byId.get(t.to)?.bank || name.get(t.to) || "?"} hint={name.get(t.to)} size={32} />
                    <span className="t">{name.get(t.from) || "?"} → {name.get(t.to) || "?"}<small>{t.note || "Transfer"}</small></span>
                    <span className="a">{inr(t.amt)}</span>
                    <button className="x" aria-label="Delete transfer" onClick={() => removeTransfer(t.id)}>×</button>
                  </li>
                )) : <li className="empty">No transfers yet. Record card bill payments, moves between banks and cash withdrawals here.</li>}
              </ul>
            </section>
          </div>
          <div className="grid stick" style={{ alignContent: "start" }}>
            <AccountForm editing={editing} onSubmit={save} onCancel={() => setEditing(null)} />
            <TransferForm accounts={accounts} onSubmit={transfer} />
          </div>
        </div>
      </main>
    </>
  );
}

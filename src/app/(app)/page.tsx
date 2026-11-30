"use client";
import Link from "next/link";
import { EMERGENCY_MONTHS } from "@/lib/constants";
import { accountBalances, avgSpend, emergencyFund, groupSum, inMonth, inr, inrShort, insights, monthName, monthShort, shiftMonth, totals } from "@/lib/finance";
import { nextDate, todayIST } from "@/lib/recurring";
import BarList from "@/components/BarList";
import CashFlowChart from "@/components/CashFlowChart";
import EntryList from "@/components/EntryList";
import Hero from "@/components/Hero";
import Logo from "@/components/Logo";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";

export default function Overview() {
  const { status, visible: entries, entries: allEntries, rules, settings, month, setMonth, reload, flash, accounts, transfers, accountFilter } = useLedger();
  const s = totals(entries, month), p = totals(entries, shiftMonth(month, -1));
  const left = s.inc - s.exp, rate = s.inc > 0 ? left / s.inc : null;
  const monthEntries = inMonth(entries, month);
  const mon = monthShort(month);
  const vs = (a: number, b: number) => (b > 0 ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)}% vs last month` : "");
  const headline =
    status !== "ready" ? "Your money, month by month"
      : !monthEntries.length ? `Nothing logged for ${monthName(month)} yet`
      : s.inc === 0 ? `You spent ${inr(s.exp)} in ${mon} with no income logged`
      : left >= 0 ? `You kept ${Math.round((rate ?? 0) * 100)}% of what you earned in ${mon}`
      : `You spent ${inr(-left)} more than you earned in ${mon}`;
  const avg = avgSpend(entries, month), target = avg * EMERGENCY_MONTHS, have = emergencyFund(entries, settings, month);
  const clients = groupSum(monthEntries.filter((e) => e.kind === "inc" && e.client), "client");
  const notes = insights(entries, settings, month);
  const today = todayIST();
  const upcoming = rules.filter((r) => r.active).map((r) => ({ r, d: nextDate(r, today) })).filter((x) => x.d).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
  const recent = [...monthEntries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 6);
  const hasSample = allEntries.some((e) => e.sample);
  const bal = accountBalances(accounts, allEntries, transfers, today);
  const activeAccts = accounts.filter((a) => !a.archived);
  const totalBal = activeAccts.reduce((t, a) => t + (bal.get(a.id) || 0), 0);

  async function sample(load: boolean) {
    try { if (load) await api.loadSample(); else await api.clearSample(); await reload(); }
    catch (err) { flash((err as Error).message); }
  }

  return (
    <>
      <Hero title="Dashboard" sub={headline} months>
        <div className="kpis">
          {([
            ["Income", inr(s.inc), vs(s.inc, p.inc)],
            ["Spent", inr(s.exp), vs(s.exp, p.exp)],
            ["Left over", inr(left), rate === null ? "" : `${Math.round(rate * 100)}% savings rate`],
            ["Saved", inr(s.sav), "Into FD, goals, emergency"],
            ["Invested", inr(s.inv), "SIPs, stocks, PPF"],
          ] as const).map(([k, v, sub]) => (
            <div className="kpi" key={k}><span>{k}</span><div className="big">{v}</div><small>{sub || " "}</small></div>
          ))}
        </div>
      </Hero>
      <main className="band">
        <div className="wrap">
          {accountFilter && <div className="banner"><span>Showing one account: {accounts.find((a) => a.id === accountFilter)?.name}.</span></div>}
          {hasSample && <div className="banner"><span>You are looking at sample data.</span><button className="link" onClick={() => sample(false)}>Clear sample data</button></div>}
          {status === "ready" && !allEntries.length && (
            <div className="banner"><span>Nothing logged yet. Add your first entry, or load six months of sample data to explore.</span>
              <span className="acts"><Link className="link" href="/entries">Add an entry</Link><button className="link" onClick={() => sample(true)}>Load sample data</button></span></div>
          )}

          <div className="grid g21">
            <section className="card">
              <h2>Cash flow, last six months</h2>
              <p className="note">Money in against money spent. The figure above each pair is what was left. Tap a month to open it.</p>
              <CashFlowChart entries={entries} month={month} onPick={setMonth} />
              <div className="legend">
                <span><i style={{ background: "var(--blue)" }} />Income</span>
                <span><i style={{ background: "var(--spend)" }} />Spent</span>
                <span><i style={{ background: "var(--acc)" }} />Selected month</span>
              </div>
            </section>
            <div className="grid" style={{ alignContent: "start" }}>
            <section className="card">
              <div className="h2row"><h2>Accounts</h2><Link className="link" href="/accounts">Manage</Link></div>
              <ul className="alist">
                {activeAccts.map((a) => {
                  const v = bal.get(a.id) || 0;
                  return <li key={a.id} className={"wl" + (accountFilter === a.id ? " sel" : "")}><span className="lrow"><Logo name={a.bank || a.name} hint={a.name} size={30} /><span>{a.name}{a.bank ? <small>{a.bank}</small> : null}</span></span><b className={v < 0 ? "neg" : ""}>{inr(v)}</b></li>;
                })}
                {activeAccts.length > 1 && <li className="tot"><span>Net worth</span><b className={totalBal < 0 ? "neg" : ""}>{inr(totalBal)}</b></li>}
              </ul>
              {activeAccts.length < 2 && <p className="note">Have more than one bank, a credit card or cash? <Link className="link" href="/accounts">Add accounts</Link> to track each balance.</p>}
            </section>
            <section className="card">
              <div className="h2row"><h2>Coming up</h2><Link className="link" href="/recurring">Manage</Link></div>
              {upcoming.length ? (
                <ul className="up">{upcoming.map(({ r, d }) => (
                  <li key={r.id}><span className="lrow"><Logo name={r.note || r.cat} hint={r.cat} size={30} /><span>{r.note || r.cat}{r.note ? <small>{r.cat}</small> : null}</span></span><span className="when">{+d.slice(8)} {monthShort(d.slice(0, 7))}</span><b className={"a " + r.kind}>{inr(r.amt)}</b></li>
                ))}</ul>
              ) : <p className="note">Set up rent, SIPs and subscriptions once on the <Link className="link" href="/recurring">Recurring</Link> page and they post themselves each month.</p>}
            </section>
            </div>
          </div>

          <div className="grid g3 mt">
            <section className="card"><h3>Where it went</h3>
              <BarList rows={groupSum(monthEntries.filter((e) => e.kind === "exp"))} empty="No spending logged this month." max={5} />
            </section>
            <section className="card"><h3>Where it came from</h3>
              <BarList rows={groupSum(monthEntries.filter((e) => e.kind === "inc"))} empty="No income logged this month." max={5} />
              {clients.length > 0 && <p className="note">Clients: {clients.map(([c, v]) => `${c} ${inrShort(v)}`).join(", ")}</p>}
            </section>
            <section className="card"><h3>Emergency fund</h3>
              <div className="meter"><i style={{ width: `${target ? Math.min(100, (have / target) * 100) : 0}%` }} /></div>
              <div className="efnums"><div>Have<b>{inr(have)}</b></div><div style={{ textAlign: "right" }}>Target<b>{target ? inr(target) : "—"}</b></div></div>
              <p className="note">{avg ? `Covers ${(have / avg).toFixed(1)} of ${EMERGENCY_MONTHS} months.` : "Log a month of spending to set a target."} <Link className="link" href="/savings">Details</Link></p>
            </section>
          </div>

          <div className="grid g11 mt">
            <section className="card"><h2>What stands out</h2>
              <ul className="ins">
                {notes.length ? notes.map((n) => (
                  <li key={n.title} className={n.tone}><b>{n.title}</b><span>{n.body}</span></li>
                )) : <li><b>Insights appear as you log.</b><span>Add income and a few expenses for this month.</span></li>}
              </ul>
            </section>
            <section className="card">
              <div className="h2row"><h2>Latest in {mon}</h2><Link className="link" href="/entries">All entries</Link></div>
              <EntryList entries={recent} empty="No entries this month." />
            </section>
          </div>
        </div>
      </main>
    </>
  );
}

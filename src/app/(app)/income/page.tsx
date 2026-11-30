"use client";
import { FREELANCE_SOURCES } from "@/lib/constants";
import { groupSum, inMonth, inr, monthName, monthShort, shiftMonth, totals } from "@/lib/finance";
import BarList from "@/components/BarList";
import Hero from "@/components/Hero";
import { useLedger } from "@/components/Ledger";

export default function Income() {
  const { visible: entries, month } = useLedger();
  const inc = entries.filter((e) => e.kind === "inc");
  const thisMonth = totals(entries, month).inc;
  const last12 = [...Array(12)].map((_, i) => shiftMonth(month, -i));
  const byMonth = last12.map((k) => [k, totals(entries, k).inc] as [string, number]);
  const six = byMonth.slice(0, 6).map((r) => r[1]);
  const avg6 = six.reduce((a, b) => a + b, 0) / 6;
  const lowest = Math.min(...six), best = Math.max(...six);
  const y = +month.slice(0, 4), fyStartYear = +month.slice(5, 7) >= 4 ? y : y - 1;
  const fyStart = `${fyStartYear}-04-01`, fyEnd = month + "-31";
  const fy = inc.filter((e) => e.date >= fyStart && e.date <= fyEnd);
  const fyFree = fy.filter((e) => FREELANCE_SOURCES.includes(e.cat)).reduce((a, e) => a + e.amt, 0);
  const monthRows = byMonth.filter((r) => r[1] > 0).map(([k, v]) => [`${monthShort(k)} ${k.slice(2, 4)}`, v] as [string, number]);

  return (
    <>
      <Hero title="Income" sub="Where your money comes from, and how steady it is." months>
        <div className="kpis">
          <div className="kpi"><span>{monthName(month)}</span><div className="big">{inr(thisMonth)}</div><small>{avg6 ? `${thisMonth >= avg6 ? "Above" : "Below"} your 6-month average` : " "}</small></div>
          <div className="kpi"><span>6-month average</span><div className="big">{inr(avg6)}</div><small>Per month</small></div>
          <div className="kpi"><span>Lowest month</span><div className="big">{inr(lowest)}</div><small>Of the last six. Plan fixed costs on this.</small></div>
          <div className="kpi"><span>Freelance this FY</span><div className="big">{inr(fyFree)}</div><small>Since 1 Apr {fyStartYear}</small></div>
        </div>
      </Hero>
      <main className="band">
        <div className="wrap">
          <div className="grid g3">
            <section className="card"><h3>Sources in {monthShort(month)}</h3>
              <BarList rows={groupSum(inMonth(inc, month))} empty="No income logged this month." />
            </section>
            <section className="card"><h3>Clients this financial year</h3>
              <BarList rows={groupSum(fy.filter((e) => e.client), "client")} empty="Add a client name to income entries to see who pays you most." />
            </section>
            <section className="card"><h3>Sources this financial year</h3>
              <BarList rows={groupSum(fy)} empty="No income this financial year yet." />
            </section>
          </div>
          <section className="card mt">
            <h2>Month by month</h2>
            <p className="note">Last 12 months up to {monthName(month)}. {best > 0 && lowest < best ? `Your best of the last six was ${inr(best)}, ${Math.round(best / Math.max(lowest, 1))}× the lowest.` : ""}</p>
            <div style={{ marginTop: 14 }}><BarList rows={monthRows} empty="No income in the last 12 months." max={12} /></div>
          </section>
          {fyFree > 0 && (
            <section className="card tint mt">
              <h3>Tax note</h3>
              <p className="note">Advance tax applies once your tax for the year passes ₹10,000. Under the presumptive scheme for professionals (section 44ADA), 50% of receipts count as income and the full advance tax is due by 15 March. This is a reminder, not tax advice.</p>
            </section>
          )}
        </div>
      </main>
    </>
  );
}

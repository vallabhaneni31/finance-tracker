"use client";
import { useEffect, useRef, useState } from "react";
import { EMERGENCY_MONTHS } from "@/lib/constants";
import { avgSpend, emergencyFund, groupSum, inr, monthShort, shiftMonth, totals } from "@/lib/finance";
import BarList from "@/components/BarList";
import Hero from "@/components/Hero";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";

export default function Savings() {
  const { visible: entries, settings, setSettings, month, flash, status } = useLedger();
  const [efInput, setEfInput] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (status === "ready") setEfInput(settings.efStart ? String(settings.efStart) : ""); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const upto = (k: string) => entries.filter((e) => e.date <= k + "-31");
  const inv = upto(month).filter((e) => e.kind === "inv"), sav = upto(month).filter((e) => e.kind === "sav");
  const invTotal = inv.reduce((a, e) => a + e.amt, 0), savTotal = sav.reduce((a, e) => a + e.amt, 0);
  const t = totals(entries, month);
  const avg = avgSpend(entries, month), target = avg * EMERGENCY_MONTHS, have = emergencyFund(entries, settings, month);
  const six = [...Array(6)].map((_, i) => shiftMonth(month, -i));
  const rows = six.map((k) => { const x = totals(entries, k); return [`${monthShort(k)} ${k.slice(2, 4)}`, x.sav + x.inv] as [string, number]; }).filter((r) => r[1] > 0);

  function onEf(val: string) {
    setEfInput(val);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const s = { efStart: Math.max(0, parseFloat(val) || 0) };
      setSettings({ ...settings, ...s });
      try { await api.saveSettings(s); flash("Saved"); } catch (err) { flash((err as Error).message); }
    }, 700);
  }

  return (
    <>
      <Hero title="Savings & investments" sub="What you have put away. Amounts are what you put in, not current market value." months>
        <div className="kpis">
          <div className="kpi"><span>Saved in {monthShort(month)}</span><div className="big">{inr(t.sav)}</div></div>
          <div className="kpi"><span>Invested in {monthShort(month)}</span><div className="big">{inr(t.inv)}</div></div>
          <div className="kpi"><span>Total saved</span><div className="big">{inr(savTotal + settings.efStart)}</div><small>Including opening balance</small></div>
          <div className="kpi"><span>Total invested</span><div className="big">{inr(invTotal)}</div><small>Since you started logging</small></div>
        </div>
      </Hero>
      <main className="band">
        <div className="wrap">
          <div className="grid g3">
            <section className="card"><h3>Emergency fund</h3>
              <p className="note">Target is {EMERGENCY_MONTHS} months of your average spending.</p>
              <div className="meter"><i style={{ width: `${target ? Math.min(100, (have / target) * 100) : 0}%` }} /></div>
              <div className="efnums"><div>Have<b>{inr(have)}</b></div><div style={{ textAlign: "right" }}>Target<b>{target ? inr(target) : "—"}</b></div></div>
              <p className="note">
                {avg ? `That covers ${(have / avg).toFixed(1)} months at your recent spend of ${inr(avg)} a month.` + (have < target ? ` ${inr(target - have)} to go.` : " Target reached.") : "Log a month of spending to set a target."}
              </p>
              <label style={{ marginTop: 12 }}>Emergency money you already had before you started logging (₹)
                <input type="number" inputMode="decimal" min="0" step="any" placeholder="0" value={efInput} onChange={(e) => onEf(e.target.value)} />
              </label>
            </section>
            <section className="card"><h3>Investments by type</h3>
              <BarList rows={groupSum(inv)} empty="No investments logged yet." />
            </section>
            <section className="card"><h3>Savings by bucket</h3>
              <BarList rows={groupSum(sav)} empty="No savings logged yet." />
            </section>
          </div>
          <section className="card mt">
            <h2>Put away each month</h2>
            <p className="note">Savings plus investments, last six months.</p>
            <div style={{ marginTop: 14 }}><BarList rows={rows} empty="Nothing put away in the last six months." max={6} /></div>
          </section>
        </div>
      </main>
    </>
  );
}

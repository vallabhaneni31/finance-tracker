"use client";
import { useState } from "react";
import { KIND_LABEL, KINDS, type Kind } from "@/lib/constants";
import { inr, monthName, monthShort } from "@/lib/finance";
import { nextDate, todayIST } from "@/lib/recurring";
import type { Rule } from "@/lib/types";
import Hero from "@/components/Hero";
import Logo from "@/components/Logo";
import RuleForm, { dayLabel } from "@/components/RuleForm";
import { useLedger } from "@/components/Ledger";
import { api, type NewRule } from "@/components/api";

const PER: Record<Kind, string> = { exp: "Fixed costs", inc: "Recurring income", sav: "Auto-savings", inv: "SIPs & investments" };

export default function Recurring() {
  const { rules, setRules, entries, reload, flash, accounts, defaultAccount } = useLedger();
  const [editing, setEditing] = useState<Rule | null>(null);
  const today = todayIST();
  const thisMonth = today.slice(0, 7);
  const live = (r: Rule) => r.active && r.start <= thisMonth && (!r.end || r.end >= thisMonth);
  const perMonth = Object.fromEntries(KINDS.map((k) => [k, rules.filter((r) => r.kind === k && live(r)).reduce((a, r) => a + r.amt, 0)])) as Record<Kind, number>;
  const subs = rules.filter((r) => live(r) && r.kind === "exp" && (r.cat === "Subscriptions" || r.cat === "Work tools" || r.cat === "Bills & recharge"));
  const subTotal = subs.reduce((a, r) => a + r.amt, 0);
  const clients = [...new Set(entries.filter((e) => e.client).map((e) => e.client))];

  const status = (r: Rule) => {
    if (!r.active) return "Paused";
    const n = nextDate(r, today);
    return n ? `Next on ${+n.slice(8)} ${monthShort(n.slice(0, 7))} ${n.slice(0, 4) !== today.slice(0, 4) ? n.slice(0, 4) : ""}`.trim() : `Ended ${monthName(r.end)}`;
  };

  async function save(v: NewRule): Promise<boolean> {
    try {
      const res = editing ? await api.updateRule(editing.id, v) : await api.createRule(v);
      setRules((rs) => (editing ? rs.map((x) => (x.id === res.rule.id ? res.rule : x)) : [...rs, res.rule]));
      setEditing(null);
      if (res.posted) await reload();
      flash((editing ? "Saved" : "Added") + (res.posted ? `, posted ${res.posted} ${res.posted === 1 ? "entry" : "entries"}` : ""));
      return true;
    } catch (err) {
      flash((err as Error).message);
      return false;
    }
  }

  async function toggle(r: Rule) {
    const { id, lastPosted, createdAt, ...rest } = r; void lastPosted; void createdAt;
    try {
      const res = await api.updateRule(id, { ...rest, active: !r.active });
      setRules((rs) => rs.map((x) => (x.id === id ? res.rule : x)));
      if (res.posted) await reload();
      flash(r.active ? "Paused. Nothing more will post until you resume." : `Resumed${res.posted ? ", posted this month's entry" : ""}. Paused months were skipped.`);
    } catch (err) { flash((err as Error).message); }
  }

  async function remove(r: Rule) {
    try {
      await api.removeRule(r.id);
      setRules((rs) => rs.filter((x) => x.id !== r.id));
      if (editing?.id === r.id) setEditing(null);
      flash(`Deleted. Entries it already posted are kept.`);
    } catch (err) { flash((err as Error).message); }
  }

  return (
    <>
      <Hero title="Recurring" accountsFilter={false} sub="Rent, SIPs, subscriptions and retainers. Set them once and they post themselves on the day each month.">
        <div className="kpis">
          {KINDS.map((k) => <div className="kpi" key={k}><span>{PER[k]}</span><div className="big">{inr(perMonth[k])}</div><small>a month</small></div>)}
        </div>
      </Hero>
      <main className="band">
        <div className="wrap grid g21">
          <section className="card">
            <h2>Your recurring entries</h2>
            <p className="note">Editing a rule changes future months only. Deleting it keeps what it already posted.</p>
            <ul className="rules">
              {rules.length ? rules.map((r) => (
                <li key={r.id} className={(editing?.id === r.id ? "edit " : "") + (r.active ? "" : "off")}>
                  <Logo name={r.note || r.cat} hint={r.cat} size={36} />
                  <div className="t">
                    <b>{r.cat}{r.client ? ` · ${r.client}` : ""}</b>
                    <small>{r.note ? r.note + " · " : ""}{KIND_LABEL[r.kind]} · monthly on the {dayLabel(r.day)}</small>
                    <small className="st">{status(r)}</small>
                  </div>
                  <span className={"a " + r.kind}>{inr(r.amt)}</span>
                  <div className="acts">
                    <button className="link" onClick={() => { setEditing(r); document.getElementById("rule-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}>Edit</button>
                    <button className="link" onClick={() => toggle(r)}>{r.active ? "Pause" : "Resume"}</button>
                    <button className="link danger" onClick={() => remove(r)}>Delete</button>
                  </div>
                </li>
              )) : <li className="empty">No recurring entries yet. Add your rent or a SIP to start.</li>}
            </ul>
          </section>
          <div className="grid stick" style={{ alignContent: "start" }}>
            {subs.length > 0 && (
              <section className="card">
                <h2>Subscriptions</h2>
                <p className="note">{inr(subTotal)} a month, {inr(subTotal * 12)} a year.</p>
                <ul className="alist">{subs.map((r) => (
                  <li key={r.id} className="wl"><span className="lrow"><Logo name={r.note || r.cat} size={28} /><span>{r.note || r.cat}<small>on the {dayLabel(r.day)}</small></span></span><b>{inr(r.amt)}</b></li>
                ))}</ul>
              </section>
            )}
            <RuleForm editing={editing} clients={clients} accounts={accounts} defaultAccount={defaultAccount} onSubmit={save} onCancel={() => setEditing(null)} />
          </div>
        </div>
      </main>
    </>
  );
}

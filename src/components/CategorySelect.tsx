"use client";
import { useState } from "react";
import { CATEGORIES, type Kind } from "@/lib/constants";
import { useLedger } from "./Ledger";
import Logo from "./Logo";
import { INCOME_BRANDS } from "@/lib/brands";

const NEW = "__new__";

/** Category dropdown with your own categories and an "Add your own" option at the end. */
export default function CategorySelect({ kind, label, value, onChange }: { kind: Kind; label: string; value: string; onChange: (v: string) => void }) {
  const { settings, setSettings } = useLedger();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const custom = settings.cats?.[kind] || [];
  const options = [...CATEGORIES[kind], ...custom.filter((c) => !CATEGORIES[kind].includes(c))];
  if (value && !options.includes(value)) options.push(value);

  function add() {
    const v = text.trim().slice(0, 40);
    if (!v) return;
    const existing = options.find((o) => o.toLowerCase() === v.toLowerCase());
    if (!existing) setSettings({ ...settings, cats: { ...settings.cats, [kind]: [...custom, v] } });
    onChange(existing || v);
    setAdding(false); setText("");
  }

  if (adding) {
    return (
      <label>{label}
        <span className="addrow">
          <input autoFocus maxLength={40} placeholder="New category name" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } if (e.key === "Escape") setAdding(false); }} />
          <button type="button" className="btn sm" onClick={add}>Add</button>
          <button type="button" className="link" onClick={() => setAdding(false)}>Cancel</button>
        </span>
      </label>
    );
  }
  // Income sources get a dropdown with platform logos.
  if (kind === "inc") {
    const dom = (c: string) => INCOME_BRANDS.find((b) => b.name === c)?.domain;
    return (
      <div className="bpick lab">
        <span>{label}</span>
        <button type="button" className="bfield rsel" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)} onBlur={() => setTimeout(() => setOpen(false), 150)}>
          <Logo name={value} domain={dom(value)} size={26} /><span>{value}</span><span className="caret" aria-hidden="true">▾</span>
        </button>
        {open && (
          <ul className="blist" role="listbox">
            {options.map((c) => (
              <li key={c}><button type="button" role="option" aria-selected={c === value} className={c === value ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(c); setOpen(false); }}>
                <Logo name={c} domain={dom(c)} size={24} />{c}
              </button></li>
            ))}
            <li className="own"><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); setAdding(true); }}>+ Add your own…</button></li>
          </ul>
        )}
      </div>
    );
  }
  return (
    <label>{label}
      <select value={value} onChange={(e) => (e.target.value === NEW ? setAdding(true) : onChange(e.target.value))}>
        {options.map((c) => <option key={c}>{c}</option>)}
        <option value={NEW}>+ Add your own…</option>
      </select>
    </label>
  );
}

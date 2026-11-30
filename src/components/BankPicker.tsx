"use client";
import { useState } from "react";
import { BANKS } from "@/lib/brands";
import Logo from "./Logo";

/** Type to search Indian banks, cards and wallets, or keep whatever you typed for anything else. */
export default function BankPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const q = value.trim().toLowerCase();
  // Show every bank when empty (the list scrolls); match any word when searching, e.g. "union" or "uco".
  const list = q ? BANKS.filter((b) => b.name.toLowerCase().includes(q) || q.split(/\s+/).every((w) => b.name.toLowerCase().includes(w))) : BANKS;
  const exact = BANKS.some((b) => b.name.toLowerCase() === q);
  return (
    <label className="bpick">Bank or provider
      <span className="bfield">
        <Logo name={value || "?"} size={28} />
        <input value={value} maxLength={40} placeholder="Search or type your own" autoComplete="off" role="combobox" aria-expanded={open}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={(e) => { onChange(e.target.value); setOpen(true); }} />
      </span>
      {open && (list.length > 0 || q) && (
        <ul className="blist" role="listbox">
          {list.map((b) => (
            <li key={b.name}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(b.name); setOpen(false); }}>
              <Logo name={b.name} domain={b.domain} size={24} />{b.name}
            </button></li>
          ))}
          {q && !exact && <li className="own"><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(false)}>Use “{value.trim()}”</button></li>}
        </ul>
      )}
    </label>
  );
}

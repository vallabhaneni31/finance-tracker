"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { monthKey } from "@/lib/finance";
import type { Entry, Rule, Settings } from "@/lib/types";
import { api } from "./api";

type Toast = { msg: string; undo?: () => Promise<void> } | null;

type Ledger = {
  status: "loading" | "ready" | "error";
  entries: Entry[];
  rules: Rule[];
  settings: Settings;
  email: string;
  month: string;
  setMonth: (k: string) => void;
  setEntries: React.Dispatch<React.SetStateAction<Entry[]>>;
  setRules: React.Dispatch<React.SetStateAction<Rule[]>>;
  setSettings: (s: Settings) => void;
  reload: () => Promise<void>;
  toast: Toast;
  flash: (msg: string, undo?: () => Promise<void>) => void;
  clearToast: () => void;
};

const Ctx = createContext<Ledger | null>(null);

export function useLedger(): Ledger {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLedger outside LedgerProvider");
  return v;
}

/** Loads the signed-in user's data once and shares it across every page. */
export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Ledger["status"]>("loading");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [settings, setSettings] = useState<Settings>({ efStart: 0 });
  const [email, setEmail] = useState("");
  const [month, setMonth] = useState(() => { const d = new Date(); return monthKey(d.getFullYear(), d.getMonth()); });
  const [toast, setToast] = useState<Toast>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reload = useCallback(async () => {
    try {
      // Entries first: loading them posts any recurring entries that came due.
      const es = await api.entries();
      const [rs, s] = await Promise.all([api.rules(), api.settings()]);
      setEntries(es); setRules(rs); setSettings(s.settings); setEmail(s.email);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const flash = useCallback((msg: string, undo?: () => Promise<void>) => {
    setToast({ msg, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), undo ? 6000 : 2500);
  }, []);

  const value = useMemo<Ledger>(() => ({
    status, entries, rules, settings, email, month, setMonth, setEntries, setRules, setSettings, reload, toast, flash,
    clearToast: () => setToast(null),
  }), [status, entries, rules, settings, email, month, reload, toast, flash]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

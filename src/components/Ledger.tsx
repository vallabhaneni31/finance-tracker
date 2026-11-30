"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { monthKey } from "@/lib/finance";
import type { Theme } from "@/lib/constants";
import type { Account, Entry, Rule, Settings, Transfer } from "@/lib/types";
import { api } from "./api";

type Toast = { msg: string; undo?: () => Promise<void> } | null;

type Ledger = {
  status: "loading" | "ready" | "error";
  entries: Entry[];
  /** Entries in the selected account, or all of them. Use this for figures and lists. */
  visible: Entry[];
  rules: Rule[];
  accounts: Account[];
  transfers: Transfer[];
  /** "" means all accounts. */
  accountFilter: string;
  /** Account new entries go to: the filtered one, else the first active one. */
  defaultAccount: string;
  setAccountFilter: (id: string) => void;
  setAccounts: React.Dispatch<React.SetStateAction<Account[]>>;
  setTransfers: React.Dispatch<React.SetStateAction<Transfer[]>>;
  setTheme: (t: Theme) => void;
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

/** Sets light/dark on <html> and remembers it so the next page load paints in the right theme. */
export function applyTheme(t: Theme) {
  if (t === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  try { localStorage.setItem("ft_theme", t); } catch {}
}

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
  const [settings, setSettings] = useState<Settings>({ efStart: 0, theme: "system", cats: {} });
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [accountFilter, setAccountFilterState] = useState("");
  const [email, setEmail] = useState("");
  const [month, setMonth] = useState(() => { const d = new Date(); return monthKey(d.getFullYear(), d.getMonth()); });
  const [toast, setToast] = useState<Toast>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reload = useCallback(async () => {
    try {
      // Entries first: loading them posts any recurring entries that came due.
      const es = await api.entries();
      const [rs, s, as, ts] = await Promise.all([api.rules(), api.settings(), api.accounts(), api.transfers()]);
      setEntries(es); setRules(rs); setSettings(s.settings); setEmail(s.email); setAccounts(as); setTransfers(ts);
      applyTheme(s.settings.theme);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { try { setAccountFilterState(localStorage.getItem("ft_account") || ""); } catch {} }, []);
  const setAccountFilter = useCallback((id: string) => {
    setAccountFilterState(id);
    try { localStorage.setItem("ft_account", id); } catch {}
  }, []);
  // Forget a filter that points at an account that no longer exists.
  const filter = accountFilter && accounts.some((a) => a.id === accountFilter) ? accountFilter : "";
  const visible = useMemo(() => (filter ? entries.filter((e) => e.accountId === filter) : entries), [entries, filter]);

  const defaultAccount = filter || accounts.find((a) => !a.archived)?.id || accounts[0]?.id || "";

  const setTheme = useCallback((t: Theme) => {
    applyTheme(t);
    setSettings((s) => ({ ...s, theme: t }));
    api.saveSettings({ theme: t }).catch(() => {});
  }, []);

  const flash = useCallback((msg: string, undo?: () => Promise<void>) => {
    setToast({ msg, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), undo ? 6000 : 2500);
  }, []);

  const value = useMemo<Ledger>(() => ({
    status, entries, visible, rules, accounts, transfers, accountFilter: filter, defaultAccount, setAccountFilter, setAccounts, setTransfers, setTheme,
    settings, email, month, setMonth, setEntries, setRules, setSettings, reload, toast, flash,
    clearToast: () => setToast(null),
  }), [status, entries, visible, rules, accounts, transfers, filter, defaultAccount, setAccountFilter, setTheme, settings, email, month, reload, toast, flash]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

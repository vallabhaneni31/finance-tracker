import type { Account, Entry, Holding, Rule, Settings, Transfer } from "@/lib/types";
import type { AccountInput, EntryInput, HoldingInput, RuleInput, TransferInput } from "@/lib/schemas";
import type { ParsedHolding } from "@/lib/holdings";
import type { ImportRow } from "@/lib/statement";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init?.headers || {}) } });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Not signed in");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

type NewEntry = Omit<EntryInput, "note" | "client"> & { note?: string; client?: string };
export type NewRule = Omit<RuleInput, "note" | "client" | "end" | "active"> & { note?: string; client?: string; end?: string; active?: boolean };

export const api = {
  entries: () => call<{ entries: Entry[] }>("/api/entries").then((r) => r.entries),
  create: (e: NewEntry) => call<{ entry: Entry }>("/api/entries", { method: "POST", body: JSON.stringify(e) }).then((r) => r.entry),
  update: (id: string, e: NewEntry) => call<{ entry: Entry }>(`/api/entries/${id}`, { method: "PUT", body: JSON.stringify(e) }).then((r) => r.entry),
  remove: (id: string) => call<{ ok: true }>(`/api/entries/${id}`, { method: "DELETE" }),
  settings: () => call<{ email: string; settings: Settings; recoveryLeft: number | null }>("/api/settings"),
  saveSettings: (s: Partial<Settings>) => call<{ settings: Settings }>("/api/settings", { method: "PUT", body: JSON.stringify(s) }),
  loadSample: () => call<{ ok: true }>("/api/sample", { method: "POST" }),
  clearSample: () => call<{ deleted: number }>("/api/sample", { method: "DELETE" }),
  rules: () => call<{ rules: Rule[] }>("/api/recurring").then((r) => r.rules),
  createRule: (r: NewRule) => call<{ rule: Rule; posted: number }>("/api/recurring", { method: "POST", body: JSON.stringify(r) }),
  updateRule: (id: string, r: NewRule) => call<{ rule: Rule; posted: number }>(`/api/recurring/${id}`, { method: "PUT", body: JSON.stringify(r) }),
  removeRule: (id: string) => call<{ ok: true }>(`/api/recurring/${id}`, { method: "DELETE" }),
  accounts: () => call<{ accounts: Account[] }>("/api/accounts").then((r) => r.accounts),
  createAccount: (a: Omit<AccountInput, "bank" | "archived" | "custom"> & { bank?: string; archived?: boolean; custom?: string }) => call<{ account: Account }>("/api/accounts", { method: "POST", body: JSON.stringify(a) }).then((r) => r.account),
  updateAccount: (id: string, a: Omit<AccountInput, "custom"> & { custom?: string }) => call<{ account: Account }>(`/api/accounts/${id}`, { method: "PUT", body: JSON.stringify(a) }).then((r) => r.account),
  removeAccount: (id: string) => call<{ ok: true }>(`/api/accounts/${id}`, { method: "DELETE" }),
  transfers: () => call<{ transfers: Transfer[] }>("/api/transfers").then((r) => r.transfers),
  createTransfer: (t: Omit<TransferInput, "note"> & { note?: string }) => call<{ transfer: Transfer }>("/api/transfers", { method: "POST", body: JSON.stringify(t) }).then((r) => r.transfer),
  removeTransfer: (id: string) => call<{ ok: true }>(`/api/transfers/${id}`, { method: "DELETE" }),
  holdings: () => call<{ holdings: Holding[] }>("/api/holdings").then((r) => r.holdings),
  addHolding: (h: Omit<HoldingInput, "isin"> & { isin?: string }) => call<{ holdings: Holding[] }>("/api/holdings", { method: "POST", body: JSON.stringify(h) }).then((r) => r.holdings),
  updateHolding: (id: string, v: { qty: number; avg: number }) => call<{ ok: true }>(`/api/holdings/${id}`, { method: "PUT", body: JSON.stringify(v) }),
  removeHolding: (id: string) => call<{ ok: true }>(`/api/holdings/${id}`, { method: "DELETE" }),
  importHoldings: (rows: ParsedHolding[], replace: boolean) => call<{ imported: number; missed: string[] }>("/api/holdings/import", { method: "POST", body: JSON.stringify({ rows, replace }) }),
  lookup: (type: "stock" | "mf", q: string) => call<{ results: { type: "stock" | "mf"; code: string; name: string; exchange?: string }[] }>(`/api/lookup?type=${type}&q=${encodeURIComponent(q)}`).then((r) => r.results),
  changePassword: (current: string, next: string) => call<{ ok: true }>("/api/auth/password", { method: "POST", body: JSON.stringify({ current, next }) }),
  signOutOthers: () => call<{ ok: true }>("/api/auth/signout-others", { method: "POST" }),
  recoveryCodes: (password: string) => call<{ codes: string[] }>("/api/auth/recovery-codes", { method: "POST", body: JSON.stringify({ password }) }).then((r) => r.codes),
  importStatement: (accountId: string, rows: ImportRow[]) => call<{ imported: number; skipped: number }>("/api/entries/bulk", { method: "POST", body: JSON.stringify({ accountId, rows }) }),
  logout: () => call<{ ok: true }>("/api/auth/logout", { method: "POST" }),
};

import type { Entry, Rule, Settings } from "@/lib/types";
import type { EntryInput, RuleInput } from "@/lib/schemas";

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
  settings: () => call<{ email: string; settings: Settings }>("/api/settings"),
  saveSettings: (s: Settings) => call<{ settings: Settings }>("/api/settings", { method: "PUT", body: JSON.stringify(s) }),
  loadSample: () => call<{ ok: true }>("/api/sample", { method: "POST" }),
  clearSample: () => call<{ deleted: number }>("/api/sample", { method: "DELETE" }),
  rules: () => call<{ rules: Rule[] }>("/api/recurring").then((r) => r.rules),
  createRule: (r: NewRule) => call<{ rule: Rule; posted: number }>("/api/recurring", { method: "POST", body: JSON.stringify(r) }),
  updateRule: (id: string, r: NewRule) => call<{ rule: Rule; posted: number }>(`/api/recurring/${id}`, { method: "PUT", body: JSON.stringify(r) }),
  removeRule: (id: string) => call<{ ok: true }>(`/api/recurring/${id}`, { method: "DELETE" }),
  logout: () => call<{ ok: true }>("/api/auth/logout", { method: "POST" }),
};

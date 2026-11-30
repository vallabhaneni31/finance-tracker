"use client";
import { THEMES } from "@/lib/constants";
import Hero from "@/components/Hero";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";

export default function SettingsPage() {
  const { email, entries, rules, accounts, reload, flash, settings, setTheme } = useLedger();
  const hasSample = entries.some((e) => e.sample);

  async function sample(load: boolean) {
    try { if (load) await api.loadSample(); else await api.clearSample(); await reload(); flash(load ? "Sample data loaded" : "Sample data cleared"); }
    catch (err) { flash((err as Error).message); }
  }
  async function logout() {
    await api.logout().catch(() => {});
    window.location.href = "/login";
  }

  return (
    <>
      <Hero title="Settings" sub="Your account and data." />
      <main className="band">
        <div className="wrap grid g11">
          <section className="card"><h3>Account</h3>
            <p style={{ margin: "0 0 12px" }}>Signed in as <b>{email || "…"}</b></p>
            <button className="btn" onClick={logout}>Sign out</button>
          </section>
          <section className="card"><h3>Appearance</h3>
            <p className="note" style={{ marginBottom: 12 }}>System follows your phone or laptop setting.</p>
            <div className="seg themes" role="group" aria-label="Theme">
              {THEMES.map((t) => <button key={t} type="button" aria-pressed={settings.theme === t} onClick={() => setTheme(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
            </div>
          </section>
          <section className="card"><h3>Your data</h3>
            <p className="note">{entries.length} entries, {accounts.length} {accounts.length === 1 ? "account" : "accounts"} and {rules.length} recurring rules, stored in your MongoDB Atlas database.</p>
            {hasSample
              ? <button className="link" onClick={() => sample(false)}>Clear sample data</button>
              : !entries.length && <button className="link" onClick={() => sample(true)}>Load six months of sample data</button>}
          </section>
        </div>
      </main>
    </>
  );
}

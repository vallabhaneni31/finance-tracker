"use client";
import { CAT_LABEL, KIND_LABEL, KINDS, THEMES, type Kind } from "@/lib/constants";
import Hero from "@/components/Hero";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";
import SecurityCard from "@/components/SecurityCard";

export default function SettingsPage() {
  const { email, entries, rules, accounts, reload, flash, settings, setSettings, setTheme } = useLedger();
  const anyCustom = KINDS.some((k) => (settings.cats?.[k] || []).length);
  async function dropCat(k: Kind, c: string) {
    const next = (settings.cats?.[k] || []).filter((x) => x !== c);
    setSettings({ ...settings, cats: { ...settings.cats, [k]: next } });
    try { await api.saveSettings({ cats: { [k]: next } }); flash(`Removed ${c}. Past entries keep it.`); } catch (err) { flash((err as Error).message); }
  }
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
          <SecurityCard />
          <section className="card"><h3>Appearance</h3>
            <p className="note" style={{ marginBottom: 12 }}>System follows your phone or laptop setting.</p>
            <div className="seg themes" role="group" aria-label="Theme">
              {THEMES.map((t) => <button key={t} type="button" aria-pressed={settings.theme === t} onClick={() => setTheme(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
            </div>
          </section>
          <section className="card"><h3>Your categories</h3>
            <p className="note" style={{ marginBottom: 10 }}>Pick “+ Add your own…” in any category dropdown to create one. Removing one here keeps it on past entries.</p>
            {anyCustom ? KINDS.filter((k) => (settings.cats?.[k] || []).length).map((k) => (
              <div key={k} style={{ marginTop: 8 }}>
                <small className="note">{CAT_LABEL[k]}s for {KIND_LABEL[k]}</small>
                <div className="chips" style={{ marginTop: 6 }}>
                  {(settings.cats?.[k] || []).map((c) => <span key={c} className="chip">{c}<button aria-label={`Remove ${c}`} onClick={() => dropCat(k, c)}>×</button></span>)}
                </div>
              </div>
            )) : <p className="note">None yet.</p>}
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

"use client";
import Hero from "@/components/Hero";
import { useLedger } from "@/components/Ledger";
import { api } from "@/components/api";

export default function SettingsPage() {
  const { email, entries, rules, reload, flash } = useLedger();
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
          <section className="card"><h3>Your data</h3>
            <p className="note">{entries.length} entries and {rules.length} recurring rules, stored in your MongoDB Atlas database.</p>
            {hasSample
              ? <button className="link" onClick={() => sample(false)}>Clear sample data</button>
              : !entries.length && <button className="link" onClick={() => sample(true)}>Load six months of sample data</button>}
          </section>
        </div>
      </main>
    </>
  );
}

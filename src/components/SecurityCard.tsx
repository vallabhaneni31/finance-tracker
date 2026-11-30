"use client";
import { useEffect, useState } from "react";
import { api } from "@/components/api";
import { useLedger } from "@/components/Ledger";

type Panel = "" | "password" | "codes";

export default function SecurityCard() {
  const { flash } = useLedger();
  const [left, setLeft] = useState<number | null | undefined>(undefined);
  const [panel, setPanel] = useState<Panel>("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [codes, setCodes] = useState<string[]>([]);

  useEffect(() => { api.settings().then((s) => setLeft(s.recoveryLeft)).catch(() => setLeft(null)); }, []);

  function open(p: Panel) { setPanel(panel === p ? "" : p); setErr(""); }

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = String(f.get("next"));
    if (next !== String(f.get("again"))) { setErr("The new passwords don't match"); return; }
    setBusy(true); setErr("");
    try {
      await api.changePassword(String(f.get("current")), next);
      setPanel(""); flash("Password changed. Other devices are signed out.");
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }

  async function makeCodes(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const c = await api.recoveryCodes(String(new FormData(e.currentTarget).get("password")));
      setCodes(c); setLeft(c.length); setPanel("");
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }

  async function signOutOthers() {
    setBusy(true);
    try { await api.signOutOthers(); flash("Signed out on every other device"); } catch (x) { flash((x as Error).message); }
    setBusy(false);
  }

  function download() {
    const text = `Money ledger recovery codes\nEach code works once. Use one on the sign-in page under "Forgot password?".\n\n${codes.join("\n")}\n`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = "money-ledger-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <section className="card"><h3>Security</h3>
      <div className="secrow">
        <div><b>Password</b><p className="note">Changing it signs out your other devices.</p></div>
        <button className="btn sm ghost" onClick={() => open("password")} aria-expanded={panel === "password"}>Change</button>
      </div>
      {panel === "password" && (
        <form className="secform" onSubmit={changePassword}>
          <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
          <label>New password<input name="next" type="password" minLength={8} autoComplete="new-password" required /></label>
          <label>New password again<input name="again" type="password" minLength={8} autoComplete="new-password" required /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn sm" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
        </form>
      )}

      <div className="secrow">
        <div><b>Recovery codes</b><p className="note">
          {left === undefined ? "…" : left === null ? "Not set up. Without them a forgotten password can't be reset." : left === 0 ? "All used. Make a new set." : `${left} of 8 left. You use one if you forget your password.`}
        </p></div>
        <button className="btn sm ghost" onClick={() => open("codes")} aria-expanded={panel === "codes"}>{left ? "New set" : "Set up"}</button>
      </div>
      {panel === "codes" && (
        <form className="secform" onSubmit={makeCodes}>
          {!!left && <p className="note">A new set replaces the old codes.</p>}
          <label>Your password<input name="password" type="password" autoComplete="current-password" required /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn sm" disabled={busy}>{busy ? "Checking…" : "Show my codes"}</button>
        </form>
      )}
      {codes.length > 0 && (
        <div className="codes">
          <p className="note"><b>Save these now.</b> They are shown once. Each works one time.</p>
          <ol>{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ol>
          <div className="row">
            <button className="btn sm" onClick={download}>Download .txt</button>
            <button className="btn sm ghost" onClick={() => navigator.clipboard.writeText(codes.join("\n")).then(() => flash("Copied"))}>Copy</button>
            <button className="link" onClick={() => setCodes([])}>I saved them</button>
          </div>
        </div>
      )}

      <div className="secrow">
        <div><b>Other devices</b><p className="note">Signs out every phone and laptop except this one.</p></div>
        <button className="btn sm ghost" disabled={busy} onClick={signOutOthers}>Sign out others</button>
      </div>
    </section>
  );
}

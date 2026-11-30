"use client";
import { useEffect, useState } from "react";

type Mode = "login" | "register" | "reset";
const TITLE: Record<Mode, string> = { login: "Sign in", register: "Create your account", reset: "Reset your password" };

export default function Login() {
  const [mode, setMode] = useState<Mode>("login");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("signedout")) setInfo("You were signed out. Sign in again.");
  }, []);

  function go(m: Mode) { setMode(m); setErr(""); setInfo(""); }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { email: f.get("email"), password: f.get("password") };
    if (mode === "reset") {
      if (f.get("password") !== f.get("again")) { setErr("The new passwords don't match"); return; }
      body.code = f.get("code");
    }
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) {
        window.location.href = "/";
        return;
      }
      setErr((await res.json().catch(() => ({}))).error || "Something went wrong");
    } catch {
      setErr("Could not reach the server");
    }
    setBusy(false);
  }

  return (
    <div className="auth">
      <main style={{ width: "100%", display: "grid", placeItems: "center" }}>
        <div className="box">
          <div className="brandrow"><span className="logo" aria-hidden="true">₹</span>Money ledger</div>
          <h2>{TITLE[mode]}</h2>
          {mode === "reset" && <p className="note">Use one of the recovery codes you saved from Settings. Each code works once.</p>}
          {info && <p className="note" role="status">{info}</p>}
          <form key={mode} onSubmit={submit} style={{ marginTop: 16 }}>
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            {mode === "reset" && (
              <label>
                Recovery code
                <input name="code" autoComplete="one-time-code" placeholder="XXXX-XXXX" autoCapitalize="characters" spellCheck={false} required />
              </label>
            )}
            <label>
              {mode === "reset" ? "New password" : "Password"}
              <input name="password" type="password" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
            </label>
            {mode === "reset" && (
              <label>
                New password again
                <input name="again" type="password" minLength={8} autoComplete="new-password" required />
              </label>
            )}
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Reset and sign in"}</button>
          </form>
          <div className="row" style={{ marginTop: 12, justifyContent: "space-between" }}>
            {mode === "login"
              ? <><button className="link" onClick={() => go("reset")}>Forgot password?</button><button className="link" onClick={() => go("register")}>Create an account</button></>
              : <button className="link" onClick={() => go("login")}>Back to sign in</button>}
          </div>
        </div>
      </main>
    </div>
  );
}

"use client";
import { useState } from "react";

export default function Login() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), password: f.get("password") }),
      });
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
          <h2>{mode === "login" ? "Sign in" : "Create your account"}</h2>
          <form onSubmit={submit} style={{ marginTop: 16 }}>
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input name="password" type="password" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
            </label>
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
          </form>
          <button className="link" style={{ marginTop: 12 }} onClick={() => { setMode(mode === "login" ? "register" : "login"); setErr(""); }}>
            {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </div>
      </main>
    </div>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LedgerProvider, useLedger } from "./Ledger";
import { api } from "./api";

const P = (d: string) => <path d={d} />;
const ICON: Record<string, React.ReactNode> = {
  home: <>{P("M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z")}</>,
  list: <>{P("M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01")}</>,
  inc: <>{P("M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6")}</>,
  sav: <>{P("M3 17l6-6 4 4 8-8M15 7h6v6")}</>,
  rep: <>{P("M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3")}</>,
  cog: <>{P("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z")}{P("M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z")}</>,
  out: <>{P("M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9")}</>,
  bank: <>{P("M3 10h18M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18M12 3 3 8h18z")}</>,
  sun: <>{P("M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4")}</>,
  moon: <>{P("M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z")}</>,
  auto: <>{P("M12 21a9 9 0 1 0 0-18v18z")}{P("M12 3a9 9 0 0 1 0 18")}</>,
  pie: <>{P("M21.2 15.9A10 10 0 1 1 8 2.8")}{P("M22 12A10 10 0 0 0 12 2v10z")}</>,
  up: <>{P("M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12")}</>,
  menu: <>{P("M3 6h18M3 12h18M3 18h18")}</>,
  close: <>{P("M18 6 6 18M6 6l12 12")}</>,
  collapse: <>{P("M11 17l-5-5 5-5M18 17l-5-5 5-5")}</>,
};
export const Icon = ({ name }: { name: string }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">{ICON[name]}</svg>;

const GROUPS = [
  { title: "", items: [{ href: "/", label: "Dashboard", icon: "home" }] },
  { title: "Money", items: [
    { href: "/accounts", label: "Accounts", icon: "bank" },
    { href: "/entries", label: "Transactions", icon: "list" },
    { href: "/import", label: "Import statement", icon: "up" },
    { href: "/income", label: "Income", icon: "inc" },
    { href: "/savings", label: "Savings & investments", icon: "sav" },
    { href: "/portfolio", label: "Portfolio", icon: "pie" },
    { href: "/recurring", label: "Recurring", icon: "rep" },
  ] },
  { title: "Account", items: [{ href: "/settings", label: "Settings", icon: "cog" }] },
];
const ALL = GROUPS.flatMap((g) => g.items);
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { toast, clearToast, email, settings, setTheme } = useLedger();
  const theme = settings.theme;
  const nextTheme = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const themeLabel = theme === "system" ? "Theme: system" : theme === "light" ? "Theme: light" : "Theme: dark";
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => { try { setCollapsed(localStorage.getItem("ft_sidebar") === "1"); } catch {} }, []);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  function toggleCollapse() {
    const v = !collapsed;
    setCollapsed(v);
    try { localStorage.setItem("ft_sidebar", v ? "1" : "0"); } catch {}
  }
  async function logout() {
    await api.logout().catch(() => {});
    window.location.href = "/login";
  }
  const current = ALL.find((n) => isActive(path, n.href));

  return (
    <div className={"shell" + (collapsed ? " collapsed" : "") + (open ? " open" : "")}>
      <aside className="side" aria-label="Main navigation">
        <div className="sbrand">
          <span className="logo" aria-hidden="true">₹</span>
          <span className="lbl">Money ledger</span>
          <button className="sclose" aria-label="Close menu" onClick={() => setOpen(false)}><Icon name="close" /></button>
        </div>
        <nav className="snav">
          {GROUPS.map((g, i) => (
            <div className="sgroup" key={i}>
              {g.title && <div className="stitle lbl">{g.title}</div>}
              {g.items.map((n) => (
                <Link key={n.href} href={n.href} title={collapsed ? n.label : undefined} aria-current={isActive(path, n.href) ? "page" : undefined}>
                  <Icon name={n.icon} /><span className="lbl">{n.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sfoot">
          <div className="user" title={email}>
            <span className="avatar" aria-hidden="true">{(email[0] || "?").toUpperCase()}</span>
            <span className="lbl ue">{email || "…"}</span>
          </div>
          <button className="sbtn" onClick={() => setTheme(nextTheme)} title={`${themeLabel}. Click for ${nextTheme}.`}>
            <Icon name={theme === "light" ? "sun" : theme === "dark" ? "moon" : "auto"} /><span className="lbl">{themeLabel}</span>
          </button>
          <button className="sbtn" onClick={logout} title="Sign out"><Icon name="out" /><span className="lbl">Sign out</span></button>
          <button className="sbtn collapse" onClick={toggleCollapse} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <Icon name="collapse" /><span className="lbl">Collapse</span>
          </button>
        </div>
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />
      <div className="main">
        <header className="mbar">
          <button className="ib2" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Icon name="menu" /></button>
          <span className="mtitle">{current?.label || "Money ledger"}</span>
          <span className="avatar sm" aria-hidden="true">{(email[0] || "?").toUpperCase()}</span>
        </header>
        {children}
      </div>
      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && <button onClick={async () => { const u = toast.undo!; clearToast(); await u(); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return <LedgerProvider><Shell>{children}</Shell></LedgerProvider>;
}

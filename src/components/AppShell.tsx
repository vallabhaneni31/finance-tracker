"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LedgerProvider, useLedger } from "./Ledger";

const ICON: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  inc: <path d="M12 19V5M5 12l7-7 7 7" />,
  sav: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  rep: <path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />,
  cog: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />,
};

export const NAV = [
  { href: "/", label: "Overview", short: "Home", icon: "home" },
  { href: "/entries", label: "Entries", short: "Entries", icon: "list" },
  { href: "/income", label: "Income", short: "Income", icon: "inc" },
  { href: "/savings", label: "Savings & investments", short: "Savings", icon: "sav" },
  { href: "/recurring", label: "Recurring", short: "Recurring", icon: "rep" },
  { href: "/settings", label: "Settings", short: "Settings", icon: "cog" },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { toast, clearToast } = useLedger();
  return (
    <>
      <nav className="topnav" aria-label="Main">
        <div className="wrap">
          <Link href="/" className="brand">Money ledger</Link>
          <div className="links">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}>{n.label}</Link>
            ))}
          </div>
        </div>
      </nav>
      <div className="page">{children}</div>
      <nav className="tabbar" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICON[n.icon]}</svg>
            <span>{n.short}</span>
          </Link>
        ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && <button onClick={async () => { const u = toast.undo!; clearToast(); await u(); }}>Undo</button>}
        </div>
      )}
    </>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return <LedgerProvider><Shell>{children}</Shell></LedgerProvider>;
}

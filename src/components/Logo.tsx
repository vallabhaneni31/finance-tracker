"use client";
import { useState } from "react";
import { findBrand, logoUrl } from "@/lib/brands";

const HUES = [210, 25, 150, 280, 340, 190, 45, 120];

/** A brand logo when we know the brand, otherwise coloured initials. */
export default function Logo({ name, hint, domain, size = 32 }: { name: string; hint?: string; domain?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  // Some banks only publish a 16px icon; show it at its own size instead of blurring it up.
  const [tiny, setTiny] = useState(false);
  const d = domain || findBrand(name, hint)?.domain;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const hue = HUES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  return (
    <span className="logo-b" style={{ width: size, height: size, ...(d && !failed ? {} : { background: `hsl(${hue} 70% 92%)`, color: `hsl(${hue} 55% 32%)` }) }} aria-hidden="true">
      {d && !failed
        ? <img src={logoUrl(d)} alt="" width={tiny ? Math.min(16, size - 8) : size - 8} height={tiny ? Math.min(16, size - 8) : size - 8} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} onLoad={(e) => setTiny(e.currentTarget.naturalWidth <= 16)} />
        : <span style={{ fontSize: size * 0.38 }}>{initials}</span>}
    </span>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { inrShort, monthShort, shiftMonth, totals } from "@/lib/finance";
import type { Entry } from "@/lib/types";

/** Six months of income vs spend, paired bars, net figure above each pair. Click a month to select it. */
export default function CashFlowChart({ entries, month, onPick }: { entries: Entry[]; month: string; onPick: (k: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ W: el.clientWidth, H: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { W, H } = size;
  const ks = [5, 4, 3, 2, 1, 0].map((i) => shiftMonth(month, -i));
  const data = ks.map((k) => ({ k, ...totals(entries, k) }));
  const max = Math.max(1, ...data.map((d) => Math.max(d.inc, d.exp)));
  const step = max > 2e5 ? 5e4 : max > 1e5 ? 25e3 : max > 4e4 ? 1e4 : max > 1e4 ? 5e3 : 1e3;
  const top = Math.ceil((max * 1.12) / step) * step;
  const ml = W < 520 ? 40 : 52, mr = 8, mt = 28, mb = 30;
  const cw = W - ml - mr, ch = H - mt - mb, g = cw / 6, bw = Math.min(34, g * 0.32);
  const y = (v: number) => mt + ch - (v / top) * ch;
  const ticks = Math.round(top / step), every = ticks > 6 ? 2 : 1;

  return (
    <div className="fig" ref={box}>
      {W > 0 && (
        <svg role="img" aria-label="Income and spending for the last six months">
          {[...Array(ticks + 1)].map((_, i) => i % every === 0 && (
            <g key={"t" + i}>
              <line x1={ml} x2={W - mr} y1={y(i * step)} y2={y(i * step)} stroke="var(--line)" />
              <text x={ml - 8} y={y(i * step) + 4} textAnchor="end">{inrShort(i * step)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = ml + g * i + g / 2, sel = d.k === month, net = d.inc - d.exp;
            return (
              <g key={d.k} onClick={() => onPick(d.k)} style={{ cursor: "pointer" }}>
                {sel && <rect x={cx - g / 2 + 3} y={mt - 24} width={g - 6} height={ch + 24} rx={8} fill="var(--acc)" opacity={0.1} />}
                <rect x={cx - bw - 2} y={y(d.inc)} width={bw} height={mt + ch - y(d.inc)} rx={3} fill="var(--blue)" />
                <rect x={cx + 2} y={y(d.exp)} width={bw} height={mt + ch - y(d.exp)} rx={3} fill="var(--spend)" />
                {(d.inc > 0 || d.exp > 0) && (
                  <text x={cx} y={y(Math.max(d.inc, d.exp)) - 8} textAnchor="middle" style={{ fill: net < 0 ? "var(--acc)" : "var(--ink)", fontWeight: 600 }}>
                    {(net >= 0 ? "+" : "") + inrShort(net)}
                  </text>
                )}
                <text x={cx} y={H - 8} textAnchor="middle" style={sel ? { fill: "var(--ink)", fontWeight: 600 } : undefined}>{monthShort(d.k)}</text>
                <rect x={cx - g / 2} y={0} width={g} height={H} fill="transparent" />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

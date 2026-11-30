import { inr } from "@/lib/finance";

export default function BarList({ rows, empty, max = 7 }: { rows: [string, number][]; empty: string; max?: number }) {
  if (!rows.length) return <p className="note">{empty}</p>;
  const top = rows[0][1] || 1;
  const total = rows.reduce((a, r) => a + r[1], 0);
  return (
    <div className="bars">
      {rows.slice(0, max).map(([name, v], i) => (
        <div key={name} className={"br" + (i === 0 ? " top1" : "")}>
          <span>{name}</span>
          <div className="tr"><i style={{ width: `${((v / top) * 100).toFixed(1)}%` }} /></div>
          <b>{inr(v)} <small>{Math.round((v / total) * 100)}%</small></b>
        </div>
      ))}
    </div>
  );
}

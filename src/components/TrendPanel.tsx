export interface TrendPoint { label: string; value: number }

/** Score-over-time card: one big number and a smooth line, in percent. */
export function TrendPanel({ caption, points }: { caption: string; points: TrendPoint[] }) {
  if (!points.length) return <section className="item p-4"><p className="text-sm text-black/55">No marks recorded yet.</p></section>;
  const last = points[points.length - 1].value;
  const change = points.length > 1 ? last - points[points.length - 2].value : null;
  const values = points.map((p) => p.value);
  const low = Math.max(0, Math.min(...values) - 8), high = Math.min(100, Math.max(...values) + 8);
  const x = (i: number) => (points.length === 1 ? 160 : 22 + (i * 276) / (points.length - 1));
  const y = (v: number) => 92 - ((v - low) / Math.max(1, high - low)) * 66;
  const path = points.map((p, i) => (i === 0 ? `M${x(0)},${y(p.value)}` : `C${(x(i - 1) + x(i)) / 2},${y(points[i - 1].value)} ${(x(i - 1) + x(i)) / 2},${y(p.value)} ${x(i)},${y(p.value)}`)).join(" ");
  return (
    <section className="item p-4">
      <div className="flex items-end justify-between gap-2">
        <div><p className="text-3xl font-bold">{last}%</p><p className="text-xs text-black/55">{caption}</p></div>
        {change !== null && <span className={`tag ${change >= 0 ? "bg-lime/60" : "bg-peach"}`}>{change >= 0 ? "▲ " : "▼ "}{Math.abs(change)} point{Math.abs(change) === 1 ? "" : "s"}</span>}
      </div>
      <svg viewBox="0 0 320 104" className="mt-2 w-full" role="img" aria-label={points.map((p) => `${p.label} ${p.value}%`).join(", ")}>
        <path d={path} fill="none" stroke="#0d0d0b" strokeWidth="2.500" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={`${p.label}-${i}`}>
            <circle cx={x(i)} cy={y(p.value)} r={i === points.length - 1 ? 5.500 : 3.500} fill="#a2e96e" stroke="#0d0d0b" strokeWidth="1.500" />
            <text x={x(i)} y={y(p.value) - 10} textAnchor="middle" fontSize="10" fontWeight="600" fill="#0d0d0b">{p.value}%</text>
          </g>
        ))}
      </svg>
      <div className="flex justify-between gap-1 text-[11px] text-black/55">{points.map((p, i) => <span key={`${p.label}-${i}`}>{p.label}</span>)}</div>
    </section>
  );
}

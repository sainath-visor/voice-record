import type { Point } from "@/lib/insights";

/** Small score-over-time line, in percent. */
export function Trend({ points, label }: { points: Point[]; label: string }) {
  const scored = points.filter((p) => p.percent !== null);
  if (!scored.length) return <p className="text-sm text-slate-400">No marks yet</p>;
  const x = (i: number) => (scored.length === 1 ? 160 : 24 + (i * 272) / (scored.length - 1));
  const y = (v: number) => 90 - v * 0.7;
  return (
    <figure>
      <svg viewBox="0 0 320 100" className="w-full" role="img" aria-label={`${label}: ${scored.map((p) => `${p.title} ${p.percent}%`).join(", ")}`}>
        <line x1="12" x2="308" y1={y(50)} y2={y(50)} stroke="#cbd5e1" strokeDasharray="4 4" />
        <polyline fill="none" stroke="#4f46e5" strokeWidth="3" points={scored.map((p, i) => `${x(i)},${y(p.percent!)}`).join(" ")} />
        {scored.map((p, i) => (
          <g key={p.recordId}>
            <circle cx={x(i)} cy={y(p.percent!)} r="4" fill="#4f46e5"><title>{`${p.title}: ${p.percent}%`}</title></circle>
            <text x={x(i)} y={y(p.percent!) - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">{p.percent}%</text>
          </g>
        ))}
      </svg>
      <figcaption className="text-xs text-slate-500">{scored.map((p) => p.title).join(" → ")} · dashed line is 50%</figcaption>
    </figure>
  );
}

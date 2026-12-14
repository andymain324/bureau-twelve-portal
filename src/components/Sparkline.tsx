import type { Valuation } from "@/lib/types";

/** A small brass line showing how a watch's estimated value has moved. */
export function Sparkline({ valuations, width = 180, height = 44 }: { valuations: Valuation[]; width?: number; height?: number }) {
  if (valuations.length < 2) return null;
  const vals = valuations.map((v) => Number(v.estimated_value));
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pad = 4;
  const pts = vals.map((v, i) => {
    const x = pad + (i / (vals.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (v - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="text-brass-500">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth="1.25" />
      <circle cx={lx} cy={ly} r="2.5" fill="currentColor" />
    </svg>
  );
}

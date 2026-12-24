/** A dial that fills with the collection: one hour marker for each piece, then a second ring after twelve. */
export function MilestoneDial({ pieces, className = "", muted = false }: { pieces: number; className?: string; muted?: boolean }) {
  const second = pieces > 12;
  const marker = (h: number) => (h % 3 === 0 ? 7 : 5);
  return (
    <svg viewBox="-100 -100 200 200" className={`${muted ? "opacity-50" : ""} ${className}`} aria-hidden>
      <circle r={98} fill="none" strokeWidth={1.4} className="stroke-brass-600" />
      <circle r={second ? 43 : 56} fill="none" strokeWidth={1} className="stroke-brass-400/60" />
      {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => {
        const lit = h <= pieces;
        const w = lit ? marker(h) : 1.6;
        return (
          <g key={h} transform={`rotate(${h * 30})`}>
            <rect x={-w / 2} y={-88} width={w} height={22} className={lit ? "fill-brass-600" : "fill-brass-400/60"} />
            {second && h <= pieces - 12 && <rect x={-marker(h) / 2} y={-60} width={marker(h)} height={10} className="fill-brass-600" />}
          </g>
        );
      })}
      <text textAnchor="middle" y={15} fontSize={44} className="fill-brass-600 font-serif">
        {pieces}
      </text>
    </svg>
  );
}

/** The value card's seal: the same dial, complete, with the figure in the middle. */
export function ValueSeal({ figure, className = "" }: { figure: string; className?: string }) {
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden>
      <circle r={98} fill="none" strokeWidth={1.4} className="stroke-brass-600" />
      {Array.from({ length: 60 }, (_, i) => (
        <rect key={i} x={i % 5 ? -0.6 : -1.5} y={-88} width={i % 5 ? 1.2 : 3} height={i % 5 ? 8 : 13} transform={`rotate(${i * 6})`} className="fill-brass-600" />
      ))}
      <circle r={66} fill="none" strokeWidth={1} className="stroke-brass-400/60" />
      <text textAnchor="middle" y={12} fontSize={34} className="fill-brass-600 font-serif">
        {figure}
      </text>
    </svg>
  );
}

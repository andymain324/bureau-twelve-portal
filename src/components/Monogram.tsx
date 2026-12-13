/** The Bureau Twelve mark: a brass ring with XII. */
export function Monogram({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="1" />
      <circle cx="24" cy="24" r="18.5" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.6" />
      <text x="24" y="29" textAnchor="middle" fontFamily="var(--font-cormorant), Georgia, serif" fontSize="14" fill="currentColor" letterSpacing="1">
        XII
      </text>
    </svg>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Monogram size={40} className={light ? "text-brass-300" : "text-brass-500"} />
      <div className="leading-tight">
        <div className={`font-serif text-xl tracking-[0.18em] uppercase ${light ? "text-cream-50" : "text-forest-900"}`}>
          Bureau Twelve
        </div>
        <div className={`text-[0.6rem] tracking-[0.35em] uppercase ${light ? "text-brass-300" : "text-brass-600"}`}>
          Timepieces
        </div>
      </div>
    </div>
  );
}

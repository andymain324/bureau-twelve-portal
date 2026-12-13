/** Shown where a watch has no photograph yet: a quiet engraved dial. */
export function WatchPlaceholder({ label }: { label: string }) {
  const ticks = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <div className="flex h-full w-full items-center justify-center bg-forest-900">
      <svg viewBox="0 0 120 120" className="w-2/5 text-brass-400/70" role="img" aria-label={`${label}: photograph to follow`}>
        <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="0.75" />
        {ticks.map((a) => (
          <line key={a} x1="60" y1="14" x2="60" y2={a % 90 === 0 ? "22" : "18"} stroke="currentColor" strokeWidth="0.75" transform={`rotate(${a} 60 60)`} />
        ))}
        <line x1="60" y1="60" x2="60" y2="32" stroke="currentColor" strokeWidth="1.25" transform="rotate(-60 60 60)" />
        <line x1="60" y1="60" x2="60" y2="24" stroke="currentColor" strokeWidth="0.75" transform="rotate(60 60 60)" />
        <circle cx="60" cy="60" r="1.6" fill="currentColor" />
      </svg>
    </div>
  );
}

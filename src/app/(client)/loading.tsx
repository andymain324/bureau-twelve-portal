/** Shown the instant a page is tapped, while it is prepared. */
export default function Loading() {
  return (
    <div role="status" className="flex min-h-[50vh] items-center justify-center">
      <span className="animate-pulse font-serif text-xl italic text-ink-soft motion-reduce:animate-none">One moment…</span>
    </div>
  );
}

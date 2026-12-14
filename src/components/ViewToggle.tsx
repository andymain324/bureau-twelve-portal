"use client";

import Link from "next/link";

function remember(v: string) {
  document.cookie = `collection_view=${v}; path=/; max-age=31536000; samesite=lax`;
}

/** List / Grid switch for My Collection. The choice is remembered in a cookie for next time. */
export function ViewToggle({ view }: { view: "list" | "grid" }) {
  const item = (v: "list" | "grid", label: string) => (
    <Link
      href={`/collection?view=${v}`}
      scroll={false}
      onClick={() => remember(v)}
      aria-current={view === v ? "true" : undefined}
      className={`px-4 py-2 text-[0.62rem] tracking-[0.22em] uppercase transition ${
        view === v ? "bg-forest-900 text-brass-300" : "text-ink-soft hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <div className="inline-flex border hairline" role="group" aria-label="Collection view">
      {item("list", "List")}
      {item("grid", "Grid")}
    </div>
  );
}

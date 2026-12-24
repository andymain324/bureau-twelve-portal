"use client";

import Link from "next/link";

function remember(cookie: string, v: string) {
  document.cookie = `${cookie}=${v}; path=/; max-age=31536000; samesite=lax`;
}

/** List / Grid switch (My Collection, Available). The choice is remembered in a cookie for next time. */
export function ViewToggle({
  view,
  path = "/collection",
  cookie = "collection_view",
  label = "Collection view",
}: {
  view: "list" | "grid";
  path?: string;
  cookie?: string;
  label?: string;
}) {
  const item = (v: "list" | "grid", label: string) => (
    <Link
      href={`${path}?view=${v}`}
      scroll={false}
      onClick={() => remember(cookie, v)}
      aria-current={view === v ? "true" : undefined}
      className={`px-4 py-2 text-[0.72rem] tracking-[0.18em] uppercase transition ${
        view === v ? "bg-forest-900 text-brass-300" : "text-ink-soft hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <div className="inline-flex border hairline" role="group" aria-label={label}>
      {item("list", "List")}
      {item("grid", "Grid")}
    </div>
  );
}

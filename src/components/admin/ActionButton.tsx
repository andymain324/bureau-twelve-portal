"use client";

import { useState, useTransition } from "react";

/** A small button that runs a server action and shows progress / result. */
export function ActionButton({
  action,
  label,
  busyLabel,
  doneLabel,
}: {
  action: () => Promise<{ error: string | null }>;
  label: string;
  busyLabel: string;
  doneLabel?: string;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setMsg(null);
            const r = await action();
            setMsg(r.error ?? doneLabel ?? null);
          })
        }
        className="border border-forest-900 px-4 py-1.5 text-[0.7rem] tracking-[0.18em] uppercase text-ink transition hover:bg-forest-900 hover:text-brass-300 disabled:opacity-50"
      >
        {pending ? busyLabel : label}
      </button>
      {msg && <span className="text-xs text-ink-soft">{msg}</span>}
    </span>
  );
}

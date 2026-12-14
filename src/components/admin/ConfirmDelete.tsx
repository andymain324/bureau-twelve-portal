"use client";

import { useState, useTransition } from "react";

/** Two-step delete: nothing is removed until Andy confirms. */
export function ConfirmDelete({
  action,
  label = "Delete",
  question = "Delete permanently?",
}: {
  action: () => Promise<{ error: string | null }>;
  label?: string;
  question?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const btn = "text-[0.62rem] tracking-[0.2em] uppercase transition";
  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className={`${btn} text-ink-soft/60 hover:text-red-800`}>
        {label}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span className="text-xs text-red-900">{question}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await action();
            setError(r.error);
            if (!r.error) setAsking(false);
          })
        }
        className={`${btn} text-red-800`}
      >
        {pending ? "Deleting…" : "Yes, delete"}
      </button>
      <button type="button" onClick={() => setAsking(false)} className={`${btn} text-ink-soft`}>
        Cancel
      </button>
      {error && <span className="text-xs text-red-800">{error}</span>}
    </span>
  );
}

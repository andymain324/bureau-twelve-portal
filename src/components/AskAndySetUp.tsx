"use client";

import { useState, useTransition } from "react";
import { askAndyToSetUp } from "@/app/(client)/welcome-actions";

/** "Or have Andy do it for you", on an empty collection. */
export function AskAndySetUp({ dark = false }: { dark?: boolean }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (done)
    return (
      <p role="status" className={`font-serif italic ${dark ? "text-brass-300" : "text-forest-800"}`}>
        Leave it with us. Send your list by text or email, whichever is easier.
      </p>
    );
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await askAndyToSetUp();
            setError(r.error);
            setDone(!r.error);
          })
        }
        className={`min-h-11 text-left text-sm underline decoration-brass-400/60 underline-offset-4 ${dark ? "text-cream-50/85 hover:text-cream-50" : "text-ink-soft hover:text-ink"}`}
      >
        {busy ? "One moment…" : "Or have us set it up for you"}
      </button>
      {error && <p className={`text-sm ${dark ? "text-brass-300" : "text-red-800"}`}>{error}</p>}
    </div>
  );
}

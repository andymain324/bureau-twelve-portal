"use client";

import { useState, useTransition } from "react";
import { expressInterest } from "@/app/(client)/available/actions";

/** "I'm interested" on an inventory piece. Once sent, a quiet confirmation replaces the button. */
export function InterestButton({ pieceId, sent: alreadySent = false, compact = false }: { pieceId: string; sent?: boolean; compact?: boolean }) {
  const [busy, start] = useTransition();
  const [sent, setSent] = useState(alreadySent);
  const [error, setError] = useState<string | null>(null);
  if (sent)
    return (
      <p className={`font-serif italic text-forest-800 ${compact ? "text-sm" : "text-base"}`}>
        Andy has your note and will be in touch.
      </p>
    );
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await expressInterest(pieceId);
            if (r.error) setError(r.error);
            else setSent(true);
          })
        }
        className={`${compact ? "px-5 py-2.5 text-[0.6rem]" : "px-7 py-3 text-[0.68rem]"} bg-forest-900 tracking-[0.24em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50`}
      >
        {busy ? "Sending…" : "I'm interested"}
      </button>
      {error && <p className="mt-2 text-xs text-red-800">{error}</p>}
    </div>
  );
}

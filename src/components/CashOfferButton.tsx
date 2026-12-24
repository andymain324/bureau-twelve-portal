"use client";

import { useState, useTransition } from "react";
import { requestCashOffer } from "@/app/(client)/actions";

/** "Request Andy's cash offer" / "I'd like to proceed": files a request Andy sees, then confirms quietly. */
export function CashOfferButton({ watchId, proceed = false, pending: alreadyPending = false, dark = false }: { watchId: string; proceed?: boolean; pending?: boolean; dark?: boolean }) {
  const [busy, start] = useTransition();
  const [sent, setSent] = useState(alreadyPending);
  const [error, setError] = useState<string | null>(null);
  if (sent)
    return (
      <p className={`font-serif text-sm italic ${dark ? "text-brass-300" : "text-forest-800"}`}>
        {proceed ? "Andy has your note and will be in touch to arrange it." : "Requested. Andy will post an offer here, usually within a day or two."}
      </p>
    );
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await requestCashOffer(watchId, proceed);
            if (r.error) setError(r.error);
            else setSent(true);
          })
        }
        className={`px-6 py-3 text-[0.72rem] tracking-[0.18em] uppercase transition disabled:opacity-50 ${
          dark ? "bg-brass-300 text-forest-950 hover:bg-cream-50" : "bg-forest-900 text-brass-300 hover:bg-forest-800"
        }`}
      >
        {busy ? "Sending…" : proceed ? "I'd like to proceed" : "Request Andy's cash offer"}
      </button>
      {error && <p className="mt-2 text-xs text-red-800">{error}</p>}
    </div>
  );
}

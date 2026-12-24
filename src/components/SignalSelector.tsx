"use client";

import { useOptimistic, useTransition, useState } from "react";
import { setSignal } from "@/app/(client)/actions";
import { SIGNAL_LABEL, type Signal } from "@/lib/types";

const OPTIONS: Signal[] = ["keep", "open_to_offers", "would_trade"];

export function SignalSelector({ watchId, value }: { watchId: string; value: Signal }) {
  const [optimistic, setOptimistic] = useOptimistic(value);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <div className="eyebrow mb-2">Your intention · private to you and Bureau Twelve</div>
      <div role="radiogroup" aria-label="Your intention for this watch" className="inline-flex border hairline">
        {OPTIONS.map((opt) => {
          const active = optimistic === opt;
          return (
            <button
              key={opt}
              role="radio"
              aria-checked={active}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setOptimistic(opt);
                  const res = await setSignal(watchId, opt);
                  setError(res.error);
                })
              }
              className={`px-4 py-2 text-[0.74rem] tracking-[0.18em] uppercase transition ${
                active ? "bg-forest-900 text-brass-300" : "text-ink-soft hover:bg-cream-200"
              }`}
            >
              {SIGNAL_LABEL[opt]}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-2 text-xs text-red-800">{error}</p>}
    </div>
  );
}

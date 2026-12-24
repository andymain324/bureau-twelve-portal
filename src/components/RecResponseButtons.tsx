"use client";

import { useOptimistic, useState, useTransition } from "react";
import { respondToRecommendation } from "@/app/(client)/selected/actions";
import type { RecResponse } from "@/lib/types";

export function RecResponseButtons({ id, value, compact = false }: { id: string; value: RecResponse | null; compact?: boolean }) {
  const [current, setCurrent] = useOptimistic(value);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const choose = (r: RecResponse) =>
    start(async () => {
      setCurrent(r);
      const res = await respondToRecommendation(id, r);
      setError(res.error);
    });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending}
          onClick={() => choose("interested")}
          aria-pressed={current === "interested"}
          className={`${compact ? "px-5 py-2 text-[0.72rem]" : "px-7 py-3 text-[0.75rem]"} tracking-[0.18em] uppercase transition ${
            current === "interested"
              ? "bg-forest-900 text-brass-300"
              : "border border-forest-900 text-ink hover:bg-forest-900 hover:text-brass-300"
          }`}
        >
          {current === "interested" ? "Interested ✓" : compact && current === "pass" ? "I'm interested after all" : "Interested"}
        </button>
        <button
          disabled={pending}
          onClick={() => choose("pass")}
          aria-pressed={current === "pass"}
          className={`${compact ? "px-5 py-2 text-[0.72rem]" : "px-7 py-3 text-[0.75rem]"} tracking-[0.18em] uppercase transition ${
            current === "pass" ? "bg-cream-200 text-ink" : "border hairline text-ink-soft hover:bg-cream-200"
          }`}
        >
          {current === "pass" ? "Passed" : "Pass"}
        </button>
      </div>
      <p className={`mt-3 text-xs text-ink-soft ${compact ? "hidden" : ""}`}>
        {current === "interested"
          ? "We'll see that you're interested and be in touch."
          : current === "pass"
            ? "Noted. You can change your mind at any time."
            : "Your answer stays between you and Bureau Twelve."}
      </p>
      {error && <p className="mt-2 text-xs text-red-800">{error}</p>}
    </div>
  );
}

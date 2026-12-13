"use client";

import { useOptimistic, useState, useTransition } from "react";
import { respondToRecommendation } from "@/app/(client)/selected/actions";
import type { RecResponse } from "@/lib/types";

export function RecResponseButtons({ id, value }: { id: string; value: RecResponse | null }) {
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
          className={`px-7 py-3 text-[0.7rem] tracking-[0.25em] uppercase transition ${
            current === "interested"
              ? "bg-forest-900 text-brass-300"
              : "border border-forest-900 text-forest-900 hover:bg-forest-900 hover:text-brass-300"
          }`}
        >
          {current === "interested" ? "Interested ✓" : "Interested"}
        </button>
        <button
          disabled={pending}
          onClick={() => choose("pass")}
          aria-pressed={current === "pass"}
          className={`px-7 py-3 text-[0.7rem] tracking-[0.25em] uppercase transition ${
            current === "pass" ? "bg-cream-200 text-ink" : "border hairline text-ink-soft hover:bg-cream-200"
          }`}
        >
          {current === "pass" ? "Passed" : "Pass"}
        </button>
      </div>
      <p className="mt-3 text-xs text-ink-soft">
        {current === "interested"
          ? "Andy will see that you're interested and be in touch."
          : current === "pass"
            ? "Noted. You can change your mind at any time."
            : "Your answer goes only to Andy."}
      </p>
      {error && <p className="mt-2 text-xs text-red-800">{error}</p>}
    </div>
  );
}

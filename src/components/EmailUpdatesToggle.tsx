"use client";

import { useState, useTransition } from "react";
import { setEmailUpdates } from "@/app/account-actions";

/** Account page: on/off for the short "something new is waiting" emails. */
export function EmailUpdatesToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const choose = (v: boolean) =>
    start(async () => {
      const prev = on;
      setOn(v);
      const r = await setEmailUpdates(v);
      if (r.error) {
        setOn(prev);
        setError(r.error);
      } else setError(null);
    });
  return (
    <section className="max-w-md space-y-4 border hairline bg-cream-50 p-8 lg:p-10">
      <h2 className="text-2xl text-ink">Email notes</h2>
      <p className="text-sm text-ink-soft">
        A short email when Andy selects a piece for you or posts a cash offer. The email only says something is waiting; the details stay in your suite.
      </p>
      <div role="radiogroup" aria-label="Email notes" className="inline-flex border hairline">
        {[
          { v: true, label: "On" },
          { v: false, label: "Off" },
        ].map((o) => (
          <button
            key={o.label}
            role="radio"
            aria-checked={on === o.v}
            disabled={pending}
            onClick={() => choose(o.v)}
            className={`px-6 py-2 text-[0.72rem] tracking-[0.18em] uppercase transition ${
              on === o.v ? "bg-forest-900 text-brass-300" : "text-ink-soft hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-red-800">{error}</p>}
    </section>
  );
}

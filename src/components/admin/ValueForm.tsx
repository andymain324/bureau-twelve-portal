"use client";

import { useActionState } from "react";
import { setMarketValue } from "@/app/admin/actions";
import { Field } from "@/components/admin/ui";

const shown = (n: number | undefined) => (n == null ? "" : n.toLocaleString("en-US", { maximumFractionDigits: 0 }));

/** Set or correct the market estimate the client sees. One figure, or a range. */
export function ValueForm({ clientId, watchId, low, high }: { clientId: string; watchId: string; low?: number; high?: number }) {
  const [state, action, pending] = useActionState(setMarketValue.bind(null, clientId, watchId), { error: null, saved: 0 });
  return (
    <form action={action}>
      <div className="grid grid-cols-2 items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="From (USD)" name="low" required defaultValue={state.typed?.low ?? shown(low)} placeholder="13,500" />
        <Field label="To" name="high" defaultValue={state.typed?.high ?? (low === high ? "" : shown(high))} placeholder="Optional" />
        <button
          disabled={pending}
          className="col-span-2 bg-forest-900 px-6 py-2.5 text-[0.72rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-60 sm:col-span-1"
        >
          {pending ? "Saving…" : low == null ? "Set value" : "Update value"}
        </button>
      </div>
      <p aria-live="polite" className="mt-2 text-xs text-ink-soft">
        {state.error ?? (state.saved > 0 ? "Saved. The client sees it now." : "")}
      </p>
    </form>
  );
}

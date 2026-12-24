"use client";

import { useActionState, useEffect, useRef } from "react";
import { addWish, type WishState } from "@/app/(client)/wishlist/actions";

export const inputClass =
  "mt-1 w-full border-0 border-b hairline bg-transparent px-0 py-2 text-ink placeholder:text-ink-soft/40 focus:border-brass-500 focus:ring-0 focus:outline-none";

export function WishForm() {
  const [state, action, pending] = useActionState<WishState, FormData>(addWish, { error: null, ok: false });
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="border hairline bg-cream-50 p-8 lg:p-10">
      <h2 className="text-2xl text-ink">Add a piece you&rsquo;re hoping to find</h2>
      <p className="mt-1 text-sm text-ink-soft">Andy sees your wishlist and keeps an eye out on your behalf.</p>
      <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2">
        <label className="block">
          <span className="eyebrow">Brand *</span>
          <input autoComplete="off" name="brand" required maxLength={80} placeholder="e.g. Rolex" className={inputClass} />
        </label>
        <label className="block">
          <span className="eyebrow">Model *</span>
          <input autoComplete="off" name="model" required maxLength={120} placeholder="e.g. Daytona" className={inputClass} />
        </label>
        <label className="block">
          <span className="eyebrow">Reference</span>
          <input autoComplete="off" name="reference" maxLength={60} placeholder="If you know it" className={inputClass} />
        </label>
        <label className="block">
          <span className="eyebrow">Budget (USD)</span>
          <input autoComplete="off" name="target_budget" inputMode="decimal" maxLength={20} placeholder="e.g. 30,000" className={inputClass} />
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="eyebrow">Priority</legend>
          <div className="mt-3 flex flex-wrap gap-x-7 gap-y-3 text-sm">
            {[
              [1, "High"],
              [2, "Medium"],
              [3, "Low"],
            ].map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2.5 text-ink-soft has-[:checked]:text-ink">
                <input type="radio" name="priority" value={v} defaultChecked={v === 2} className="peer sr-only" />
                <span
                  aria-hidden
                  className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-brass-500/60 transition peer-checked:border-forest-900 peer-focus-visible:ring-1 peer-focus-visible:ring-brass-500 peer-focus-visible:ring-offset-2 peer-checked:[&>span]:scale-100 peer-checked:[&>span]:opacity-100"
                >
                  <span className="h-1.5 w-1.5 scale-0 opacity-0 rounded-full bg-forest-900 transition" />
                </span>
                <span className="tracking-wide">{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block sm:col-span-2">
          <span className="eyebrow">Notes</span>
          <textarea name="notes" rows={2} maxLength={1000} placeholder="Dial colour, year, condition, anything that matters to you" className={`${inputClass} resize-none`} />
        </label>
      </div>
      {state.error && <p className="mt-4 text-sm text-red-800">{state.error}</p>}
      {state.ok && <p className="mt-4 font-serif italic text-forest-800">Added to your wishlist.</p>}
      <button
        disabled={pending}
        className="mt-8 bg-forest-900 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50"
      >
        {pending ? "Adding…" : "Add to wishlist"}
      </button>
    </form>
  );
}

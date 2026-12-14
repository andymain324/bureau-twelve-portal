"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addOwnWatch, type AddWatchState } from "@/app/(client)/actions";
import { ReferenceLookupButton } from "@/components/ReferenceLookupButton";
import { WatchOptionSelects } from "@/components/WatchOptionSelects";
import { inputClass } from "@/components/WishForm";
import type { Watch } from "@/lib/types";

/** The fields a client may fill in for a piece they own. Valuations stay with Andy. */
export function OwnWatchFields({ w }: { w?: Watch }) {
  return (
    <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      <label className="block">
        <span className="eyebrow">Brand *</span>
        <input autoComplete="off" name="brand" required maxLength={80} defaultValue={w?.brand} placeholder="e.g. Rolex" className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">Model *</span>
        <input autoComplete="off" name="model" required maxLength={120} defaultValue={w?.model} placeholder="e.g. Submariner Date" className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">Reference</span>
        <input autoComplete="off" name="reference" maxLength={60} defaultValue={w?.reference ?? ""} placeholder="If you know it" className={inputClass} />
      </label>
      <ReferenceLookupButton />
      <label className="block sm:col-span-2">
        <span className="eyebrow">Details</span>
        <input autoComplete="off" name="specs" maxLength={400} defaultValue={w?.specs ?? ""} placeholder="Case size, material, movement (or use Look up)" className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">Year</span>
        <input autoComplete="off" name="year" inputMode="numeric" maxLength={4} defaultValue={w?.year ?? ""} placeholder="e.g. 2021" className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">Date you bought it</span>
        <input autoComplete="off" name="purchase_date" type="date" defaultValue={w?.purchase_date ?? ""} className={inputClass} />
      </label>
      <WatchOptionSelects condition={w?.condition} includes={w?.includes} selectClass={inputClass} />
    </div>
  );
}

const buttonClass = "bg-forest-900 px-8 py-3 text-[0.65rem] tracking-[0.25em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50";

/** "Add a piece you own": for watches bought elsewhere. */
export function OwnWatchForm({ startOpen = false }: { startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [state, action, pending] = useActionState<AddWatchState, FormData>(addOwnWatch, { error: null, ok: false });
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (!open)
    return (
      <div className="text-center">
        <button type="button" onClick={() => setOpen(true)} className="border border-forest-900 px-8 py-3 text-[0.65rem] tracking-[0.25em] uppercase text-ink transition hover:bg-forest-900 hover:text-brass-300">
          + Add a piece you own
        </button>
      </div>
    );

  return (
    <form ref={formRef} action={action} className="border hairline bg-cream-50 p-8 lg:p-10">
      <h2 className="text-2xl text-ink">Add a piece you own</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Bought something elsewhere? Record it here. Andy is notified and will add a valuation. You can add photos and papers once it&rsquo;s saved.
      </p>
      <div className="mt-8">
        <OwnWatchFields />
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <button disabled={pending} className={buttonClass}>
          {pending ? "Adding…" : "Add to my collection"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-[0.65rem] tracking-[0.2em] uppercase text-ink-soft hover:text-ink">
          Close
        </button>
        {state.error && <p className="text-sm text-red-800">{state.error}</p>}
        {state.ok && <p className="text-sm text-ink-soft">Added. Andy has been notified.</p>}
      </div>
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { grailFromWish, nameGrail, type GrailState } from "@/app/(client)/wishlist/grail/actions";
import { inputClass } from "@/components/WishForm";

/** Name the Grail, or change it while it is still being sought. */
export function GrailForm({ current }: { current?: { brand: string; model: string; reference: string | null } }) {
  const [state, action, pending] = useActionState<GrailState, FormData>(nameGrail, { error: null, ok: false });
  return (
    <form action={action} className="border hairline bg-cream-50 p-8 lg:p-10">
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        <label className="block">
          <span className="eyebrow">Brand *</span>
          <input autoComplete="off" name="brand" required maxLength={80} defaultValue={current?.brand} placeholder="e.g. Patek Philippe" className={inputClass} />
        </label>
        <label className="block">
          <span className="eyebrow">Model *</span>
          <input autoComplete="off" name="model" required maxLength={120} defaultValue={current?.model} placeholder="e.g. World Time" className={inputClass} />
        </label>
        <label className="block">
          <span className="eyebrow">Reference</span>
          <input autoComplete="off" name="reference" maxLength={60} defaultValue={current?.reference ?? ""} placeholder="If you know it" className={inputClass} />
        </label>
      </div>
      {state.error && <p className="mt-4 text-sm text-red-800">{state.error}</p>}
      <button
        disabled={pending}
        className="mt-8 bg-forest-900 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50"
      >
        {pending ? "Saving…" : current ? "Change my Grail" : "Name my Grail"}
      </button>
    </form>
  );
}

/** Raises a wishlist piece to the Grail. */
export function MakeGrailButton({ wishId, label = "Make this my Grail" }: { wishId: string; label?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await grailFromWish(wishId);
            setError(r.error);
            if (r.ok) router.push("/wishlist/grail");
          })
        }
        className="py-1 text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink disabled:opacity-50"
      >
        {pending ? "Saving…" : label}
      </button>
      {error && <span className="text-xs text-red-800">{error}</span>}
    </span>
  );
}

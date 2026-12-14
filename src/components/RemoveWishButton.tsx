"use client";

import { useState, useTransition } from "react";
import { removeWish } from "@/app/(client)/wishlist/actions";

export function RemoveWishButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const btn = "text-[0.65rem] tracking-[0.2em] uppercase transition";
  if (!confirming)
    return (
      <button onClick={() => setConfirming(true)} className={`${btn} text-ink-soft/60 hover:text-ink`}>
        Remove
      </button>
    );
  return (
    <span className="flex items-center gap-4">
      <span className="text-xs text-ink-soft">Remove this piece?</span>
      <button disabled={pending} onClick={() => start(() => removeWish(id))} className={`${btn} text-red-800`}>
        {pending ? "Removing…" : "Yes, remove"}
      </button>
      <button onClick={() => setConfirming(false)} className={`${btn} text-ink-soft`}>
        Keep
      </button>
    </span>
  );
}

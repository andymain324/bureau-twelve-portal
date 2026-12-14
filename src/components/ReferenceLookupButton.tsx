"use client";

import { useRef, useState } from "react";
import { lookupReferenceAction } from "@/app/ai-actions";

/** Sits inside a watch form. Reads the reference, asks Bureau Twelve Intelligence,
 *  and fills brand / model / details as suggestions. Nothing is saved until the form is. */
export function ReferenceLookupButton() {
  const ref = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    const form = ref.current?.closest("form");
    if (!form) return;
    const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
    setBusy(true);
    setMsg("Looking up… this can take up to a minute.");
    const r = await lookupReferenceAction(field("reference")?.value ?? "", field("brand")?.value ?? null);
    setBusy(false);
    if (r.error || !r.result) return setMsg(r.error ?? "No result.");
    if (!r.result.found) return setMsg(r.result.note ?? "That reference couldn't be confirmed. Please fill the details in by hand.");
    const set = (name: string, v: string | null) => {
      const el = field(name);
      if (el && v) el.value = v;
    };
    set("brand", r.result.brand);
    set("model", r.result.model);
    set("specs", r.result.specs);
    setMsg(`Filled in by Bureau Twelve Intelligence. Please check before saving.${r.result.note ? " " + r.result.note : ""}`);
  }

  return (
    <div className="sm:col-span-full">
      <button
        ref={ref}
        type="button"
        onClick={run}
        disabled={busy}
        className="border border-forest-900 px-4 py-1.5 text-[0.6rem] tracking-[0.22em] uppercase text-ink transition hover:bg-forest-900 hover:text-brass-300 disabled:opacity-50"
      >
        {busy ? "Looking up…" : "Look up reference"}
      </button>
      {msg && <p className="mt-2 text-xs text-ink-soft">{msg}</p>}
    </div>
  );
}

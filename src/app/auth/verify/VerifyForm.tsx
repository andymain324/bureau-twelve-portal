"use client";

import { useActionState, useEffect } from "react";
import { verifySignInCode, type CodeState } from "@/app/account-actions";

const field =
  "w-full border-0 border-b hairline bg-transparent px-0 py-2.5 text-center font-serif text-2xl tracking-[0.5em] text-cream-50 placeholder:text-cream-50/20 focus:border-brass-300 focus:ring-0 focus:outline-none";

export function VerifyForm() {
  const [state, action, pending] = useActionState<CodeState, FormData>(verifySignInCode, { error: null, ok: false });
  // A full page load, so the new (two-step) session cookie is used everywhere.
  useEffect(() => {
    if (state.ok) window.location.assign("/");
  }, [state]);
  return (
    <form action={action} className="space-y-7">
      <label className="block">
        <span className="eyebrow !text-brass-300">Code</span>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus placeholder="000000" className={field} />
      </label>
      {state.error && <p className="text-sm text-brass-300">{state.error}</p>}
      <button
        disabled={pending || state.ok}
        className="w-full border border-brass-400 py-3 text-xs tracking-[0.3em] uppercase text-brass-300 transition hover:bg-brass-400 hover:text-forest-950 disabled:opacity-50"
      >
        {pending || state.ok ? "Entering…" : "Enter"}
      </button>
    </form>
  );
}

"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePassword, type PasswordState } from "@/app/account-actions";
import { inputClass } from "@/components/WishForm";

const MIN = 10;

/** Change password: asks for the current one first, so an unattended signed-in screen can't be used to lock someone out. */
export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, { error: null, ok: false });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} noValidate className="max-w-md space-y-6 border hairline bg-cream-50 p-8 lg:p-10">
      <h2 className="text-2xl text-ink">Change your password</h2>
      <label className="block">
        <span className="eyebrow">Current password</span>
        <input name="current" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">New password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={MIN} className={inputClass} />
        <span className="mt-1 block text-xs text-ink-soft">At least {MIN} characters.</span>
      </label>
      <label className="block">
        <span className="eyebrow">Confirm new password</span>
        <input name="confirm" type="password" autoComplete="new-password" required minLength={MIN} className={inputClass} />
      </label>
      {state.error && <p className="text-sm text-red-800">{state.error}</p>}
      {state.ok && <p className="font-serif italic text-forest-800">Your password has been changed.</p>}
      <button
        disabled={pending}
        className="bg-forest-900 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}

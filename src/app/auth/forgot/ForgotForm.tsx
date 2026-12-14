"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type ForgotState } from "../actions";
import { authButton, authField } from "../AuthShell";

export function ForgotForm() {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, { sent: false, error: null });
  if (state.sent) {
    return (
      <div className="text-center">
        <p className="font-serif text-lg leading-relaxed text-cream-50/85">
          If that email belongs to a Bureau Twelve client, a link to set a new password is on its way.
        </p>
        <Link href="/login" className="mt-10 inline-block text-[0.62rem] tracking-[0.25em] uppercase text-brass-300 hover:text-cream-50">
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-7">
      <p className="text-sm leading-relaxed text-cream-50/70">Enter the email you use for Bureau Twelve and we&rsquo;ll send you a link.</p>
      <label className="block">
        <span className="eyebrow !text-brass-300">Email</span>
        <input name="email" type="email" autoComplete="email" required className={authField} />
      </label>
      {state.error && <p className="text-sm text-brass-300">{state.error}</p>}
      <button disabled={pending} className={authButton}>
        {pending ? "Sending…" : "Send link"}
      </button>
      <div className="text-center">
        <Link href="/login" className="text-[0.62rem] tracking-[0.25em] uppercase text-cream-50/50 hover:text-cream-50">
          Back to sign in
        </Link>
      </div>
    </form>
  );
}

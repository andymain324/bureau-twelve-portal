"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type LoginState } from "./actions";

const field =
  "w-full border-0 border-b hairline bg-transparent px-0 py-2.5 text-cream-50 placeholder:text-cream-50/30 focus:border-brass-300 focus:ring-0 focus:outline-none";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: null });
  return (
    <form action={action} className="space-y-7">
      <label className="block">
        <span className="eyebrow !text-brass-300">Email</span>
        <input name="email" type="email" autoComplete="email" required className={field} />
      </label>
      <label className="block">
        <span className="eyebrow !text-brass-300">Password</span>
        <input name="password" type="password" autoComplete="current-password" required className={field} />
      </label>
      {state.error && <p className="text-sm text-brass-300">{state.error}</p>}
      <button
        disabled={pending}
        className="w-full border border-brass-400 py-3 text-xs tracking-[0.18em] uppercase text-brass-300 transition hover:bg-brass-400 hover:text-forest-950 disabled:opacity-50"
      >
        {pending ? "Entering…" : "Enter"}
      </button>
      <div className="text-center">
        <Link href="/auth/forgot" className="text-[0.72rem] tracking-[0.18em] uppercase text-cream-50/75 hover:text-cream-50">
          Forgot password?
        </Link>
      </div>
    </form>
  );
}

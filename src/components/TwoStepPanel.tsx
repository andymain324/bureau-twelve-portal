"use client";

import { useActionState, useState, useTransition } from "react";
import { confirmTwoStep, startTwoStep, turnOffTwoStep, type CodeState, type TwoStepSetup } from "@/app/account-actions";
import { inputClass } from "@/components/WishForm";

const button =
  "bg-forest-900 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50";
const quiet = "text-[0.72rem] tracking-[0.2em] uppercase text-ink-soft hover:text-ink";

/** Account page: turn two-step sign-in (an authenticator app code after the password) on or off. */
export function TwoStepPanel({ enabled }: { enabled: boolean }) {
  return (
    <section className="max-w-md space-y-5 border hairline bg-cream-50 p-8 lg:p-10">
      <div>
        <h2 className="text-2xl text-ink">Two-step sign-in</h2>
        <p className="mt-2 text-sm text-ink-soft">
          {enabled
            ? "On. After your password, you’ll be asked for a code from your authenticator app."
            : "An extra lock on your suite: after your password, a 6-digit code from an authenticator app on your phone (such as Google Authenticator, Microsoft Authenticator or 1Password)."}
        </p>
      </div>
      {enabled ? <TurnOff /> : <TurnOn />}
    </section>
  );
}

function TurnOn() {
  const [setup, setSetup] = useState<TwoStepSetup | null>(null);
  const [starting, start] = useTransition();
  if (!setup || "error" in setup)
    return (
      <div className="space-y-3">
        {setup && "error" in setup && <p className="text-sm text-red-800">{setup.error}</p>}
        <button disabled={starting} onClick={() => start(async () => setSetup(await startTwoStep()))} className={button}>
          {starting ? "Preparing…" : "Turn on"}
        </button>
      </div>
    );
  return <Confirm setup={setup} onCancel={() => setSetup(null)} />;
}

function Confirm({ setup, onCancel }: { setup: { factorId: string; qr: string; secret: string }; onCancel: () => void }) {
  const [state, action, pending] = useActionState<CodeState, FormData>(confirmTwoStep.bind(null, setup.factorId), { error: null, ok: false });
  if (state.ok) return <p className="font-serif italic text-forest-800">Two-step sign-in is now on. You&rsquo;ll be asked for a code next time you sign in.</p>;
  return (
    <form action={action} className="space-y-5">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
        <li>Open your authenticator app and add a new account by scanning this code.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <div className="inline-block border hairline bg-white p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={setup.qr} alt="QR code for your authenticator app" width={176} height={176} />
      </div>
      <p className="text-xs text-ink-soft">
        Can&rsquo;t scan? Enter this key in the app instead:
        <span className="mt-1 block break-all font-mono text-[0.8rem] tracking-wider text-ink">{setup.secret}</span>
      </p>
      <label className="block max-w-[12rem]">
        <span className="eyebrow">Code from the app</span>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required placeholder="000000" className={inputClass} />
      </label>
      {state.error && <p className="text-sm text-red-800">{state.error}</p>}
      <div className="flex items-center gap-6">
        <button disabled={pending} className={button}>{pending ? "Checking…" : "Confirm"}</button>
        <button type="button" onClick={onCancel} className={quiet}>Cancel</button>
      </div>
    </form>
  );
}

function TurnOff() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<CodeState, FormData>(turnOffTwoStep, { error: null, ok: false });
  if (state.ok) return <p className="font-serif italic text-forest-800">Two-step sign-in is now off.</p>;
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className={quiet}>
        Turn off
      </button>
    );
  return (
    <form action={action} className="space-y-5">
      <label className="block max-w-[12rem]">
        <span className="eyebrow">Current code from the app</span>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required placeholder="000000" className={inputClass} />
      </label>
      {state.error && <p className="text-sm text-red-800">{state.error}</p>}
      <div className="flex items-center gap-6">
        <button disabled={pending} className={button}>{pending ? "Checking…" : "Turn off"}</button>
        <button type="button" onClick={() => setOpen(false)} className={quiet}>Cancel</button>
      </div>
    </form>
  );
}

"use client";

import { useActionState, useState, useTransition } from "react";
import { authButton, authField } from "../AuthShell";
import { acceptInvitation, renewInvitation, type AcceptState } from "./actions";

export function AcceptForm({ invitation, firstName, email }: { invitation: string; firstName: string; email: string }) {
  const [state, action, pending] = useActionState<AcceptState, FormData>(acceptInvitation.bind(null, invitation), { problem: null, state: "valid" });
  if (state.state === "expired") return <ExpiredInvitation invitation={invitation} firstName={firstName} />;
  return (
    <form action={action} className="space-y-7">
      <div className="text-center">
        <h2 className="font-serif text-2xl text-cream-50">Welcome{firstName ? `, ${firstName}` : ""}.</h2>
        <p className="mt-3 text-base leading-relaxed text-cream-50/80">
          Your private suite is ready. Choose a password and step inside.
        </p>
      </div>
      <label className="block">
        <span className="eyebrow !text-brass-300">Your email</span>
        <input name="username" type="email" autoComplete="username" readOnly value={email} className={`${authField} opacity-80`} />
      </label>
      <label className="block">
        <span className="eyebrow !text-brass-300">Password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={72} className={authField} />
        <span className="mt-2 block text-sm text-cream-50/75">At least 10 characters.</span>
      </label>
      <label className="block">
        <span className="eyebrow !text-brass-300">Confirm password</span>
        <input name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={72} className={authField} />
      </label>
      {(state.problem || state.state !== "valid") && (
        <p role="alert" className="text-sm text-brass-300">
          {state.problem ?? "This invitation has already been used. Please sign in with your email and password."}
        </p>
      )}
      <button disabled={pending} className={authButton}>
        {pending ? "Opening…" : "Enter the suite"}
      </button>
    </form>
  );
}

export function ExpiredInvitation({ invitation, firstName }: { invitation: string; firstName: string }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (sent)
    return (
      <div className="text-center" role="status">
        <h2 className="font-serif text-2xl text-cream-50">It&rsquo;s on its way.</h2>
        <p className="mt-4 text-base leading-relaxed text-cream-50/80">
          A fresh invitation has been sent to the email address where you received this one. It stays open for one week.
        </p>
      </div>
    );
  return (
    <div className="text-center">
      <h2 className="font-serif text-2xl text-cream-50">Your place is still here{firstName ? `, ${firstName}` : ""}.</h2>
      <p className="mt-4 text-base leading-relaxed text-cream-50/80">
        For your privacy, invitations close after a week. Request a new one and it will arrive in your inbox in a moment.
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await renewInvitation(invitation);
            setSent(r.sent);
            setError(r.error);
          })
        }
        className={`${authButton} mt-10`}
      >
        {pending ? "Sending…" : "Request a new invitation"}
      </button>
      {error && (
        <p role="alert" className="mt-4 text-sm text-brass-300">
          {error}
        </p>
      )}
    </div>
  );
}

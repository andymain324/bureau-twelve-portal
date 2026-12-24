"use client";

import { createBrowserClient } from "@supabase/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { authButton, authField } from "../AuthShell";

type Stage = "checking" | "form" | "expired" | "saving";
type Kind = "invite" | "reset";

const MIN = 10;

export function SetPassword() {
  const router = useRouter();
  // detectSessionInUrl off: this page reads the link itself, so nothing else uses it up first.
  const supabase = useMemo(
    () =>
      createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
        auth: { detectSessionInUrl: false },
      }),
    [],
  );
  const [stage, setStage] = useState<Stage>("checking");
  const [kind, setKind] = useState<Kind>("invite");
  const [error, setError] = useState<string | null>(null);
  const linkRef = useRef<{ token_hash: string; type: "invite" | "recovery" } | null>(null);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const clean = () => window.history.replaceState(null, "", window.location.pathname);

    (async () => {
      const type = hash.get("type") ?? query.get("type");
      if (type === "recovery") setKind("reset");
      if (hash.get("error") || query.get("error")) {
        clean();
        return setStage("expired");
      }
      let ok = false;
      if (hash.get("access_token") && hash.get("refresh_token")) {
        const { error } = await supabase.auth.setSession({
          access_token: hash.get("access_token")!,
          refresh_token: hash.get("refresh_token")!,
        });
        ok = !error;
      } else if (query.get("token_hash") && type) {
        // Used only when the form is sent, so email scanners that open links can't use it up first.
        linkRef.current = { token_hash: query.get("token_hash")!, type: type as "invite" | "recovery" };
        ok = true;
      } else if (query.get("code")) {
        const { error } = await supabase.auth.exchangeCodeForSession(query.get("code")!);
        ok = !error;
      } else {
        const { data } = await supabase.auth.getUser();
        ok = Boolean(data.user);
      }
      clean();
      setStage(ok ? "form" : "expired");
    })();
  }, [supabase]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    const confirm = String(f.get("confirm") ?? "");
    if (password.length < MIN) return setError(`Please use at least ${MIN} characters.`);
    if (password !== confirm) return setError("The two passwords don’t match.");
    setError(null);
    setStage("saving");
    if (linkRef.current) {
      const { error: used } = await supabase.auth.verifyOtp(linkRef.current);
      if (used) return setStage("expired");
      linkRef.current = null;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setStage("form");
      return setError(/different from the old/i.test(error.message) ? "Please choose a password you haven’t used before." : "That didn’t work. Please try again.");
    }
    router.replace("/");
    router.refresh();
  }

  if (stage === "checking") return <p className="text-center font-serif italic text-cream-50/75">One moment…</p>;

  if (stage === "expired") {
    return (
      <div className="text-center">
        <h2 className="font-serif text-2xl text-cream-50">This link has expired</h2>
        <p className="mt-4 text-sm leading-relaxed text-cream-50/70">
          For your security, links work once and for a limited time. Request a fresh one below, or ask Andy to resend your invitation.
        </p>
        <Link href="/auth/forgot" className={`${authButton} mt-10 block text-center`}>
          Send a new link
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-7">
      <div className="text-center">
        <h2 className="font-serif text-2xl text-cream-50">{kind === "invite" ? "Welcome to Bureau Twelve" : "Choose a new password"}</h2>
        <p className="mt-3 text-sm leading-relaxed text-cream-50/70">
          {kind === "invite"
            ? "Choose a password for your Private Client Suite. You’ll use it with your email to sign in."
            : "Choose a new password for your Private Client Suite."}
        </p>
      </div>
      <label className="block">
        <span className="eyebrow !text-brass-300">New password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={MIN} className={authField} />
        <span className="mt-1 block text-xs text-cream-50/75">At least {MIN} characters.</span>
      </label>
      <label className="block">
        <span className="eyebrow !text-brass-300">Confirm password</span>
        <input name="confirm" type="password" autoComplete="new-password" required minLength={MIN} className={authField} />
      </label>
      {error && <p className="text-sm text-brass-300">{error}</p>}
      <button disabled={stage === "saving"} className={authButton}>
        {stage === "saving" ? "Saving…" : kind === "invite" ? "Enter the suite" : "Save and sign in"}
      </button>
    </form>
  );
}

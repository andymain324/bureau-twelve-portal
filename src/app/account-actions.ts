"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error: string | null; ok: boolean };
const MIN = 10;

export async function changePassword(_prev: PasswordState, f: FormData): Promise<PasswordState> {
  const me = await getCurrentProfile();
  if (!me) return { error: "Please sign in again.", ok: false };
  const current = String(f.get("current") ?? "");
  const password = String(f.get("password") ?? "");
  if (password.length < MIN) return { error: `Please use at least ${MIN} characters.`, ok: false };
  if (password !== String(f.get("confirm") ?? "")) return { error: "The two new passwords don’t match.", ok: false };
  if (password === current) return { error: "Please choose a password different from your current one.", ok: false };

  // Check the current password on a separate, throwaway session so the person's own session
  // (and its two-step sign-in level) is left exactly as it is.
  const checker = createPlainClient(supabaseUrl(), supabaseKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: wrong } = await checker.auth.signInWithPassword({ email: me.email, password: current });
  if (!wrong) await checker.auth.signOut({ scope: "local" });
  const supabase = await createClient();
  if (wrong) return { error: "Your current password isn’t right. Please try again.", ok: false };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "That didn’t work. Please try again.", ok: false };
  return { error: null, ok: true };
}

// ---------- Two-step sign-in (authenticator app) ----------

export type TwoStepSetup = { factorId: string; qr: string; secret: string } | { error: string };
export type CodeState = { error: string | null; ok: boolean };

const cleanCode = (f: FormData) => String(f.get("code") ?? "").replace(/\D/g, "");

/** Step 1: create an unconfirmed authenticator for this person and return its QR code. */
export async function startTwoStep(): Promise<TwoStepSetup> {
  const me = await getCurrentProfile();
  if (!me) return { error: "Please sign in again." };
  const supabase = await createClient();
  // Clear any half-finished attempt first (an unconfirmed factor blocks a new one).
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) {
    if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "Bureau Twelve", friendlyName: "Authenticator app" });
  if (error || !data) return { error: "Two-step sign-in could not be started just now. Please try again." };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Step 2: the first code from the app confirms it, and two-step sign-in is on. */
export async function confirmTwoStep(factorId: string, _prev: CodeState, f: FormData): Promise<CodeState> {
  const code = cleanCode(f);
  if (code.length !== 6) return { error: "Please enter the 6-digit code from your app.", ok: false };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: "That code didn’t match. Codes change every 30 seconds; please try the current one.", ok: false };
  revalidatePath("/account");
  revalidatePath("/admin/account");
  return { error: null, ok: true };
}

/** Turning it off asks for a current code, so an unattended screen can't be used to weaken the account. */
export async function turnOffTwoStep(_prev: CodeState, f: FormData): Promise<CodeState> {
  const code = cleanCode(f);
  if (code.length !== 6) return { error: "Please enter the 6-digit code from your app.", ok: false };
  const supabase = await createClient();
  const { data: list } = await supabase.auth.mfa.listFactors();
  const factor = list?.totp?.[0];
  if (!factor) return { error: null, ok: true };
  const { error: bad } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (bad) return { error: "That code didn’t match. Please try the current one.", ok: false };
  const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
  if (error) return { error: "That didn’t work. Please try again.", ok: false };
  revalidatePath("/account");
  revalidatePath("/admin/account");
  return { error: null, ok: true };
}

/** At sign-in: the code that completes a two-step sign-in. */
export async function verifySignInCode(_prev: CodeState, f: FormData): Promise<CodeState> {
  const code = cleanCode(f);
  if (code.length !== 6) return { error: "Please enter the 6-digit code from your app.", ok: false };
  const supabase = await createClient();
  const { data: list } = await supabase.auth.mfa.listFactors();
  const factor = list?.totp?.[0];
  if (!factor) return { error: "Please sign in again.", ok: false };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return { error: "That code didn’t match. Codes change every 30 seconds; please try the current one.", ok: false };
  redirect("/");
}

// ---------- Email notes ----------
/** The client's own choice: short emails when Andy selects a piece or posts a cash offer. */
export async function setEmailUpdates(on: boolean): Promise<{ error: string | null }> {
  const me = await getCurrentProfile();
  if (!me) return { error: "Please sign in again." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ email_updates: on }).eq("id", me.id);
  revalidatePath("/account");
  return { error: error ? "That didn’t save. Please try again." : null };
}

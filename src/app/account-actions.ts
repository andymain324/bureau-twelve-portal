"use server";

import { getCurrentProfile } from "@/lib/auth";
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

  const supabase = await createClient();
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: me.email, password: current });
  if (wrong) return { error: "Your current password isn’t right. Please try again.", ok: false };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "That didn’t work. Please try again.", ok: false };
  return { error: null, ok: true };
}

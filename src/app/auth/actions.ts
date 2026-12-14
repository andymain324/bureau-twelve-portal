"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

export type ForgotState = { sent: boolean; error: string | null };

/** Emails a "set a new password" link. Always answers the same way, so nobody can test which emails have accounts. */
export async function requestPasswordReset(_prev: ForgotState, f: FormData): Promise<ForgotState> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { sent: false, error: "Please enter your email address." };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "clients.bureautwelve.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  // Implicit flow: the link works even if the client opens the email on another device.
  const supabase = createPlainClient(supabaseUrl(), supabaseKey(), {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${proto}://${host}/auth/welcome` });
  return { sent: true, error: null };
}

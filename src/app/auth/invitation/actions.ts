"use server";

import { redirect } from "next/navigation";
import { invitationCall, siteOrigin, type InvitationState } from "@/lib/invitations";
import { createClient } from "@/lib/supabase/server";

export type AcceptState = { problem: string | null; state: InvitationState };

/** Chooses the password for a new client and takes them straight into their suite. */
export async function acceptInvitation(key: string, _prev: AcceptState, f: FormData): Promise<AcceptState> {
  const password = String(f.get("password") ?? "");
  if (password.length < 10) return { problem: "Please use at least 10 characters.", state: "valid" };
  if (password !== String(f.get("confirm") ?? "")) return { problem: "The two passwords don’t match.", state: "valid" };
  const r = await invitationCall({ action: "accept", key, password });
  if (r.state === "unavailable") return { problem: "That didn’t work. Please try again in a moment.", state: "valid" };
  if (!r.email) return { problem: r.problem ?? null, state: r.state ?? "unknown" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: r.email, password });
  redirect(error ? "/login" : "/");
}

/** "Request a new invitation": a fresh one-week link, only ever sent to the address on file. */
export async function renewInvitation(key: string): Promise<{ sent: boolean; error: string | null }> {
  const r = await invitationCall({ action: "renew", key, site: await siteOrigin() });
  if (r.sent) return { sent: true, error: null };
  return { sent: false, error: "We couldn’t send it just now. Please try again in a few minutes." };
}

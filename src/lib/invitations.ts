import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type InvitationState = "valid" | "expired" | "accepted" | "inactive" | "unknown" | "unavailable";
export type InvitationReply = { state?: InvitationState; email?: string; first_name?: string; sent?: boolean; problem?: string };

/** This site's own address, so a preview's invitations open on that preview. */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "clients.bureautwelve.com";
  return `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
}

/** Talks to the `client-invitations` Edge Function, which holds the keys this app never sees. */
export async function callInvitations(body: Record<string, unknown>) {
  const supabase = await createClient();
  return supabase.functions.invoke("client-invitations", { body });
}

export async function invitationCall(body: Record<string, unknown>): Promise<InvitationReply> {
  const { data, error } = await callInvitations(body);
  if (error || !data) return { state: "unavailable" };
  return data as InvitationReply;
}

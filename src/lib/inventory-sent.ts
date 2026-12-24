import type { SupabaseClient } from "@supabase/supabase-js";

/** Messages of this client's still-open "interested" notes, so a piece already asked about shows as sent. */
export async function openInterestMessages(supabase: SupabaseClient, clientId: string): Promise<Set<string>> {
  const { data } = await supabase
    .from("contact_requests")
    .select("message")
    .eq("client_id", clientId)
    .eq("type", "inventory_interest")
    .neq("status", "closed");
  return new Set((data ?? []).map((r) => r.message as string));
}

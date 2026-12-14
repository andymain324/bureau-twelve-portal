"use server";

import { aiConfigured, lookupReference, type ReferenceLookup } from "@/lib/ai";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const CLIENT_LOOKUPS_PER_HOUR = 20;

export type LookupResult = { error: string | null; result: ReferenceLookup | null };

/** "Look up" on a watch form: suggests brand, model and details from a reference number. Saves nothing. */
export async function lookupReferenceAction(reference: string, brand: string | null): Promise<LookupResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Please sign in again.", result: null };
  const ref = String(reference ?? "").trim().slice(0, 60);
  if (ref.length < 2) return { error: "Type the reference number first.", result: null };
  if (!aiConfigured()) return { error: "Bureau Twelve Intelligence is not switched on yet.", result: null };

  const supabase = await createClient();
  if (profile.role !== "admin") {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await supabase
      .from("ai_lookups")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .gte("created_at", since);
    if ((count ?? 0) >= CLIENT_LOOKUPS_PER_HOUR) return { error: "Please try again a little later.", result: null };
  }
  await supabase.from("ai_lookups").insert({ user_id: profile.id, kind: "reference" });

  try {
    const result = await lookupReference(ref, brand?.trim() || null);
    return { error: null, result };
  } catch (err) {
    console.error("reference lookup failed", err);
    return { error: "The lookup didn't work just now. You can fill the details in by hand.", result: null };
  }
}

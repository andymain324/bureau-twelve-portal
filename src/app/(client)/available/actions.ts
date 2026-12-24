"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireClient } from "@/lib/auth";
import { getPiece, interestMessage } from "@/lib/inventory";
import { alertAndy } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";

/** "I'm interested" on a piece in Andy's inventory: files a note in the requests Andy already watches.
 *  The wording comes from the live feed, never from the browser. */
export async function expressInterest(pieceId: string): Promise<{ error: string | null }> {
  const me = await requireClient();
  const piece = await getPiece(pieceId);
  if (piece === undefined) return { error: "The inventory is being refreshed. Please try again in a moment." };
  if (piece === null) return { error: "This piece is no longer available. Andy can tell you more." };
  const supabase = await createClient();
  const message = interestMessage(piece);
  const { data: existing } = await supabase
    .from("contact_requests")
    .select("id")
    .eq("type", "inventory_interest")
    .eq("message", message)
    .neq("status", "closed")
    .limit(1);
  if (existing?.length) return { error: null };
  const { error } = await supabase.from("contact_requests").insert({ type: "inventory_interest", message });
  if (error) return { error: "Could not send. Please try again." };
  after(() => alertAndy(me.full_name || me.email, "is interested in one of your available pieces"));
  revalidatePath("/", "layout");
  return { error: null };
}

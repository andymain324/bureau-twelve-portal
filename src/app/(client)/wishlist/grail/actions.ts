"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireClient } from "@/lib/auth";
import { alertAndy } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export type GrailState = { error: string | null; ok: boolean };
type Named = { brand: string; model: string; reference: string | null; wishlist_item_id: string | null };

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max) || null;

/** Names the Grail, or changes the one being sought. The database keeps it to one, and refuses once we are on the trail. */
async function save(me: Profile, g: Named): Promise<GrailState> {
  const supabase = await createClient();
  const { data: open } = await supabase.from("grails").select("id, brand, model, status").eq("client_id", me.id).neq("status", "found").maybeSingle();
  if (open?.status === "trail") return { error: "We are already on the trail of your Grail. Leave a note with your concierge if you would like to change it.", ok: false };
  const { error, count } = open
    ? await supabase.from("grails").update(g, { count: "exact" }).eq("id", open.id)
    : await supabase.from("grails").insert(g, { count: "exact" });
  if (error || !count) return { error: "Could not save. Please try again.", ok: false };
  if (!open || open.brand !== g.brand || open.model !== g.model) {
    // Reaches Andy through the requests and tasks he already watches.
    await supabase.from("contact_requests").insert({
      type: "question",
      message: `My Grail is the ${g.brand} ${g.model}${g.reference ? ` (Ref. ${g.reference})` : ""}.`,
    });
    after(() => alertAndy(me.full_name || me.email, "named their Grail"));
  }
  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export async function nameGrail(_prev: GrailState, f: FormData): Promise<GrailState> {
  const me = await requireClient();
  const brand = clean(f.get("brand"), 80);
  const model = clean(f.get("model"), 120);
  if (!brand || !model) return { error: "Please give the brand and model.", ok: false };
  return save(me, { brand, model, reference: clean(f.get("reference"), 60), wishlist_item_id: null });
}

/** "Make this my Grail" on a wishlist piece. */
export async function grailFromWish(id: string): Promise<GrailState> {
  const me = await requireClient();
  const supabase = await createClient();
  const { data: w } = await supabase.from("wishlist_items").select("brand, model, reference").eq("id", id).eq("client_id", me.id).maybeSingle();
  if (!w) return { error: "That piece is no longer on your wishlist.", ok: false };
  return save(me, { brand: w.brand.trim().slice(0, 80), model: w.model.trim().slice(0, 120), reference: w.reference?.slice(0, 60) ?? null, wishlist_item_id: id });
}

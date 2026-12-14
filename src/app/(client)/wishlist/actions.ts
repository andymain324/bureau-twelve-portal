"use server";

import { revalidatePath } from "next/cache";
import { requireClient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type WishState = { error: string | null; ok: boolean };

const clean = (v: FormDataEntryValue | null, max = 200) => {
  const s = String(v ?? "").trim().slice(0, max);
  return s.length ? s : null;
};

export async function addWish(_prev: WishState, form: FormData): Promise<WishState> {
  const profile = await requireClient();
  const brand = clean(form.get("brand"), 80);
  const model = clean(form.get("model"), 120);
  if (!brand || !model) return { error: "Please give at least the brand and model.", ok: false };

  const budgetRaw = clean(form.get("target_budget"), 20)?.replace(/[^0-9.]/g, "");
  const budget = budgetRaw ? Number(budgetRaw) : null;
  if (budget != null && (!Number.isFinite(budget) || budget < 0)) return { error: "Please enter the budget as a number.", ok: false };
  const priority = Number(form.get("priority"));

  const supabase = await createClient();
  const { error } = await supabase.from("wishlist_items").insert({
    client_id: profile.id,
    brand,
    model,
    reference: clean(form.get("reference"), 60),
    notes: clean(form.get("notes"), 1000),
    target_budget: budget,
    priority: [1, 2, 3].includes(priority) ? priority : 2,
  });
  if (error) return { error: "Could not save. Please try again.", ok: false };
  revalidatePath("/wishlist");
  revalidatePath("/");
  return { error: null, ok: true };
}

export async function removeWish(id: string) {
  await requireClient();
  const supabase = await createClient();
  // Privacy rules only let a client delete their own items.
  const { data: item } = await supabase.from("wishlist_items").select("photo_path").eq("id", id).single();
  const { error } = await supabase.from("wishlist_items").delete().eq("id", id);
  if (!error && item?.photo_path) await supabase.storage.from("wishlist-photos").remove([item.photo_path]);
  revalidatePath("/wishlist");
  revalidatePath("/");
}

/** Records (or clears) a wishlist photo after the browser has uploaded it. Old photo is removed. */
export async function setWishPhoto(id: string, path: string | null): Promise<{ error: string | null }> {
  const profile = await requireClient();
  if (path && !path.startsWith(`${profile.id}/${id}/`)) return { error: "Unexpected file location." };
  const supabase = await createClient();
  const { data: before } = await supabase.from("wishlist_items").select("photo_path").eq("id", id).single();
  const { error, count } = await supabase.from("wishlist_items").update({ photo_path: path }, { count: "exact" }).eq("id", id);
  if (error || !count) return { error: "Could not save the photo. Please try again." };
  if (before?.photo_path && before.photo_path !== path) await supabase.storage.from("wishlist-photos").remove([before.photo_path]);
  revalidatePath("/wishlist");
  revalidatePath("/");
  return { error: null };
}

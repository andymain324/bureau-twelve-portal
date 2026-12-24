"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireClient } from "@/lib/auth";
import { refreshEstimate } from "@/lib/estimates";
import { alertAndy } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import { SIGNAL_LABEL, type Signal } from "@/lib/types";
import { cleanIncludes } from "@/lib/watch-options";

/** Client sets keep / open to offers / would trade on one of their own watches. */
export async function setSignal(watchId: string, status: Signal) {
  await requireClient();
  if (!(status in SIGNAL_LABEL)) return { error: "Unknown choice." };
  const supabase = await createClient();
  // Privacy rules in the database reject this unless the watch is theirs.
  const { error } = await supabase.from("signals").upsert({ watch_id: watchId, status }, { onConflict: "watch_id" });
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath("/", "layout");
  return { error: null };
}

/** Client asks Andy for a cash offer on one of their pieces, or says they'd like to proceed with one. */
export async function requestCashOffer(watchId: string, proceed = false): Promise<{ error: string | null }> {
  const me = await requireClient();
  const supabase = await createClient();
  const { data: w } = await supabase.from("watches").select("brand, model").eq("id", watchId).single();
  if (!w) return { error: "Watch not found." };
  const { error } = await supabase.from("contact_requests").insert({
    type: "cash_offer",
    watch_id: watchId,
    message: proceed
      ? `I'd like to proceed with your cash offer on my ${w.brand} ${w.model}.`
      : `Could you make me a cash offer on my ${w.brand} ${w.model}?`,
  });
  if (error) return { error: "Could not send. Please try again." };
  after(() => alertAndy(me.full_name || me.email, proceed ? "would like to proceed with your cash offer" : "asked for a cash offer"));
  revalidatePath("/", "layout");
  return { error: null };
}

// ---------- Client-added watches (pieces bought elsewhere) ----------
// The database decides what a client may change: only watches they added
// themselves, and only files they uploaded. These actions just tidy input.

export type Result = { error: string | null };

const text = (f: FormData, k: string, max = 200) => {
  const v = String(f.get(k) ?? "").trim().slice(0, max);
  return v.length ? v : null;
};
const year = (f: FormData) => {
  const n = Number(String(f.get("year") ?? "").replace(/[^0-9]/g, ""));
  return n >= 1800 && n <= 2100 ? n : null;
};
const date = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};
function watchFields(f: FormData) {
  return {
    brand: text(f, "brand", 80) ?? "",
    model: text(f, "model", 120) ?? "",
    reference: text(f, "reference", 60),
    year: year(f),
    purchase_date: date(f, "purchase_date"),
    condition: text(f, "condition", 200),
    includes: cleanIncludes(f.get("includes")),
    specs: text(f, "specs", 400),
  };
}

export async function addOwnWatch(f: FormData): Promise<{ error: string | null; id: string | null }> {
  const profile = await requireClient();
  const fields = watchFields(f);
  if (!fields.brand || !fields.model) return { error: "Please give the brand and model.", id: null };
  const supabase = await createClient();
  const { data, error } = await supabase.from("watches").insert({ client_id: profile.id, ...fields }).select("id").single();
  if (error || !data) return { error: "Could not add the watch. Please try again.", id: null };
  await supabase.from("signals").insert({ watch_id: data.id, status: "keep" });
  // Let Andy know, through the requests he already watches.
  await supabase.from("contact_requests").insert({
    type: "question",
    watch_id: data.id,
    message: `I've added a watch to my collection: ${fields.brand} ${fields.model}${fields.reference ? ` (Ref. ${fields.reference})` : ""}. I would welcome your thoughts on it.`,
  });
  // Bureau Twelve Intelligence estimate, prepared in the background after the page responds.
  after(() => refreshEstimate(data.id));
  after(() => alertAndy(profile.full_name || profile.email, "added a watch to their collection"));
  revalidatePath("/", "layout");
  return { error: null, id: data.id };
}

export async function updateOwnWatch(watchId: string, f: FormData): Promise<void> {
  await requireClient();
  const fields = watchFields(f);
  if (!fields.brand || !fields.model) return;
  const supabase = await createClient();
  await supabase.from("watches").update(fields).eq("id", watchId);
  revalidatePath("/", "layout");
}

export async function removeOwnWatch(watchId: string): Promise<Result> {
  await requireClient();
  const supabase = await createClient();
  const { data: files } = await supabase.from("watch_files").select("storage_path").eq("watch_id", watchId);
  if (files?.length) await supabase.storage.from("watch-files").remove(files.map((x) => x.storage_path));
  const { error, count } = await supabase.from("watches").delete({ count: "exact" }).eq("id", watchId);
  revalidatePath("/", "layout");
  if (error || !count) return { error: "Only pieces you added yourself can be removed." };
  return { error: null };
}

export async function recordOwnWatchFile(watchId: string, kind: "photo" | "document", label: string, storagePath: string): Promise<Result> {
  const profile = await requireClient();
  if (!storagePath.startsWith(`${profile.id}/${watchId}/`)) return { error: "Unexpected file location." };
  if (kind !== "photo" && kind !== "document") return { error: "Unknown file type." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("watch_files")
    .insert({ watch_id: watchId, kind, label: label.slice(0, 120) || "File", storage_path: storagePath });
  revalidatePath("/", "layout");
  return { error: error ? "Could not save the file. Please try again." : null };
}

export async function removeOwnFile(fileId: string): Promise<Result> {
  await requireClient();
  const supabase = await createClient();
  const { data } = await supabase.from("watch_files").select("storage_path").eq("id", fileId).single();
  if (data) await supabase.storage.from("watch-files").remove([data.storage_path]);
  const { error, count } = await supabase.from("watch_files").delete({ count: "exact" }).eq("id", fileId);
  revalidatePath("/", "layout");
  if (error || !count) return { error: "Only files you uploaded can be removed." };
  return { error: null };
}

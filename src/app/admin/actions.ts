"use server";

import { detectDistinctions } from "@/lib/distinctions";
import { DIAL_LABEL, DRAWING_LABEL, GRAIL_STATUS_LABEL, METAL_LABEL } from "@/lib/grail";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { latestEstimate } from "@/lib/collection";
import type { MarketEstimate } from "@/lib/types";
import { createClient } from "@/lib/supabase/server";
import { refreshEstimate } from "@/lib/estimates";
import { callInvitations, siteOrigin } from "@/lib/invitations";
import { sendClientNotice, type NoticeKind } from "@/lib/notify";
import { cleanIncludes } from "@/lib/watch-options";

// Every action re-checks that the caller is Andy. The database's own rules
// enforce the same thing again, so a mistake here still cannot leak data.

const text = (f: FormData, k: string, max = 500) => {
  const v = String(f.get(k) ?? "").trim().slice(0, max);
  return v.length ? v : null;
};
const num = (f: FormData, k: string) => {
  const raw = String(f.get(k) ?? "").replace(/[^0-9.\-]/g, "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};
const int = (f: FormData, k: string) => {
  const n = num(f, k);
  return n == null ? null : Math.round(n);
};
const date = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};

async function db() {
  await requireAdmin();
  return createClient();
}
const refresh = (clientId: string) => {
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
};
export type Result = { error: string | null; emailed?: boolean };
const fail = (e: { message: string } | null): Result => ({ error: e ? e.message : null });

// ---------- Client profile ----------
/** Private Client or The Twelve; only The Twelve carry a number (1–12). */
function tierFields(f: FormData) {
  const twelve = String(f.get("tier")) === "the_twelve";
  const n = int(f, "member_number");
  return { tier: twelve ? "the_twelve" : "client", member_number: twelve && n && n >= 1 && n <= 12 ? n : null };
}

export async function updateClientProfile(clientId: string, f: FormData): Promise<void> {
  const supabase = await db();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: text(f, "full_name", 120) ?? "",
      phone: text(f, "phone", 40),
      preferences: text(f, "preferences", 2000),
      ...tierFields(f),
      member_since: date(f, "member_since") ?? undefined,
    })
    .eq("id", clientId);
  await supabase.from("client_notes").upsert({ client_id: clientId, notes: text(f, "private_notes", 5000) ?? "" });
  refresh(clientId);
  if (error) {
    const why = /twelve|cap/i.test(error.message) ? "twelve_full" : /unique|duplicate/i.test(error.message) ? "number_taken" : "failed";
    redirect(`/admin/clients/${clientId}?profile=${why}`);
  }
}

// ---------- Inviting clients ----------
/** Emails a one-week invitation through the `client-invitations` function (which holds Supabase's secret key). */
async function sendInvite(email: string, fullName: string): Promise<{ id: string | null; error: string | null }> {
  await requireAdmin();
  const { data, error } = await callInvitations({ action: "send", email, full_name: fullName, site: await siteOrigin() });
  if (error) {
    let message = "The invitation could not be sent. Please try again.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = body.error;
    } catch {}
    return { id: null, error: message };
  }
  return { id: (data as { id?: string })?.id ?? null, error: null };
}

export type InviteState = { error: string | null };

export async function inviteClient(_prev: InviteState, f: FormData): Promise<InviteState> {
  const supabase = await db();
  const email = (text(f, "email", 254) ?? "").toLowerCase();
  const fullName = text(f, "full_name", 120) ?? "";
  if (!fullName) return { error: "Please enter the client’s name." };
  if (!email) return { error: "Please enter the client’s email." };
  const r = await sendInvite(email, fullName);
  if (r.error || !r.id) return { error: r.error ?? "The invitation could not be sent." };
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: text(f, "phone", 40),
      ...tierFields(f),
      member_since: date(f, "member_since") ?? undefined,
    })
    .eq("id", r.id);
  revalidatePath("/admin");
  if (error) {
    // The invitation went out; only the extra details failed (e.g. The Twelve is full). Andy can fix them on the client page.
    redirect(`/admin/clients/${r.id}?invited=partial`);
  }
  redirect(`/admin/clients/${r.id}?invited=1`);
}

/** Sends the invitation email again to a client who has not chosen a password yet. */
export async function resendInvite(clientId: string): Promise<Result> {
  const supabase = await db();
  const { data } = await supabase.from("profiles").select("email, full_name, role").eq("id", clientId).single();
  if (!data || data.role !== "client") return { error: "Client not found." };
  const r = await sendInvite(data.email, data.full_name);
  revalidatePath("/admin", "layout");
  return { error: r.error };
}

// ---------- Archive / delete a client ----------
async function manageClient(action: "archive" | "restore" | "delete", clientId: string): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.functions.invoke("manage-client", { body: { action, client_id: clientId } });
  if (error) {
    let message = "That didn’t work. Please try again.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = body.error;
    } catch {}
    return { error: message };
  }
  return { error: null };
}

export async function archiveClient(clientId: string): Promise<Result> {
  const r = await manageClient("archive", clientId);
  if (!r.error) revalidatePath("/admin", "layout");
  return r;
}

export async function restoreClient(clientId: string): Promise<Result> {
  const r = await manageClient("restore", clientId);
  if (!r.error) revalidatePath("/admin", "layout");
  return r;
}

export async function deleteClient(clientId: string, typedName: string): Promise<Result> {
  const supabase = await db();
  const { data } = await supabase.from("profiles").select("full_name, email, role, archived_at").eq("id", clientId).single();
  if (!data || data.role !== "client") return { error: "Client not found." };
  if (!data.archived_at) return { error: "Archive this client first, then delete." };
  if (typedName.trim().toLowerCase() !== (data.full_name || data.email || "").trim().toLowerCase())
    return { error: "The name doesn’t match. Type it exactly as shown." };
  const r = await manageClient("delete", clientId);
  if (r.error) return r;
  redirect("/admin?deleted=1");
}

// ---------- Watches ----------
function watchFields(f: FormData) {
  return {
    brand: text(f, "brand", 80) ?? "",
    model: text(f, "model", 120) ?? "",
    reference: text(f, "reference", 60),
    year: int(f, "year"),
    purchase_date: date(f, "purchase_date"),
    condition: text(f, "condition", 200),
    includes: cleanIncludes(f.get("includes")),
    specs: text(f, "specs", 400),
  };
}

export async function addWatch(clientId: string, f: FormData): Promise<void> {
  const supabase = await db();
  const fields = watchFields(f);
  if (!fields.brand || !fields.model) return;
  const { data } = await supabase.from("watches").insert({ client_id: clientId, ...fields }).select("id").single();
  if (data) {
    await supabase.from("watch_private").insert({ watch_id: data.id, serial: text(f, "serial", 80), purchase_price: num(f, "purchase_price") });
    await supabase.from("signals").insert({ watch_id: data.id, status: "keep" });
  }
  refresh(clientId);
}

export async function updateWatch(clientId: string, watchId: string, f: FormData): Promise<void> {
  const supabase = await db();
  const fields = watchFields(f);
  if (!fields.brand || !fields.model) return;
  // Distinctions: left as they were, they keep following the description; changed, Andy's list stands.
  const ticked = f.getAll("complication").map(String).sort().join();
  const complications =
    ticked === String(f.get("complications_auto") ?? "") || ticked === [...detectDistinctions(fields)].sort().join() ? null : ticked.split(",").filter(Boolean);
  await supabase.from("watches").update({ ...fields, complications }).eq("id", watchId);
  await supabase
    .from("watch_private")
    .upsert({ watch_id: watchId, serial: text(f, "serial", 80), purchase_price: num(f, "purchase_price") });
  refresh(clientId);
}

export async function deleteWatch(clientId: string, watchId: string): Promise<Result> {
  const supabase = await db();
  const { data: files } = await supabase.from("watch_files").select("storage_path").eq("watch_id", watchId);
  if (files?.length) await supabase.storage.from("watch-files").remove(files.map((x) => x.storage_path));
  const { error } = await supabase.from("watches").delete().eq("id", watchId);
  refresh(clientId);
  return fail(error);
}

// ---------- Your record + the Grail ----------
/** Removes a milestone (offered only when the collection no longer meets it). */
export async function removeMilestone(clientId: string, id: string): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("milestones").delete().eq("id", id);
  refresh(clientId);
  return fail(error);
}

const oneOf = <T extends string>(v: FormDataEntryValue | null, allowed: Record<T, string>) =>
  Object.keys(allowed).includes(String(v)) ? (String(v) as T) : null;

export async function saveGrail(clientId: string, grailId: string | null, f: FormData): Promise<Result> {
  const supabase = await db();
  const brand = text(f, "brand", 80);
  const model = text(f, "model", 120);
  if (!brand || !model) return { error: "Please give the brand and model." };
  const today = new Date().toISOString().slice(0, 10);
  const { data: before } = grailId
    ? await supabase.from("grails").select("brand, model, status, andy_note, note_on, found_on").eq("id", grailId).maybeSingle()
    : { data: null };
  if (grailId && !before) return { error: "This Grail no longer exists. Please reload the page." };
  const status = oneOf(f.get("status"), GRAIL_STATUS_LABEL) ?? "sought";
  const note = text(f, "andy_note", 600);
  const newNote = note !== (before?.andy_note ?? null);
  const fields = {
    brand,
    model,
    reference: text(f, "reference", 60),
    status,
    andy_note: note,
    note_on: !note ? null : newNote ? today : before?.note_on ?? today,
    found_on: status === "found" ? date(f, "found_on") ?? before?.found_on ?? today : null,
    watch_id: status === "found" ? text(f, "watch_id", 40) : null,
    drawing: oneOf(f.get("drawing"), DRAWING_LABEL),
    dial: oneOf(f.get("dial"), DIAL_LABEL),
    metal: oneOf(f.get("metal"), METAL_LABEL),
  };
  const { error } = grailId
    ? await supabase.from("grails").update(fields).eq("id", grailId)
    : await supabase.from("grails").insert({ client_id: clientId, ...fields });
  if (error) return { error: error.code === "23505" ? "They already have a Grail being sought. Mark that one as found first." : "Could not save. Please try again." };
  // Only news is worth an email: a new note, or a change of status.
  if (f.get("notify") === "on" && ((note && newNote) || (before && before.status !== status))) await queueNotice(supabase, clientId, "grail");
  refresh(clientId);
  return { error: null };
}

export async function deleteGrail(clientId: string, id: string): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("grails").delete().eq("id", id);
  refresh(clientId);
  return fail(error);
}

// ---------- Valuations ----------
export async function addValuation(clientId: string, watchId: string, f: FormData): Promise<void> {
  const supabase = await db();
  const value = num(f, "estimated_value");
  if (value == null || value < 0) return;
  await supabase.from("valuations").insert({
    watch_id: watchId,
    estimated_value: value,
    valued_on: date(f, "valued_on") ?? new Date().toISOString().slice(0, 10),
    note: text(f, "note", 500),
  });
  refresh(clientId);
}

export async function deleteValuation(clientId: string, valuationId: string): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("valuations").delete().eq("id", valuationId);
  refresh(clientId);
  return fail(error);
}

// ---------- Files (uploaded from the browser first, then recorded here) ----------
export async function recordWatchFile(
  clientId: string,
  watchId: string,
  kind: "photo" | "document",
  label: string,
  storagePath: string,
): Promise<Result> {
  const supabase = await db();
  if (!storagePath.startsWith(`${clientId}/${watchId}/`)) return { error: "Unexpected file location." };
  const { error } = await supabase
    .from("watch_files")
    .insert({ watch_id: watchId, kind, label: label.slice(0, 120) || "File", storage_path: storagePath });
  refresh(clientId);
  return fail(error);
}

export async function deleteWatchFile(clientId: string, fileId: string): Promise<Result> {
  const supabase = await db();
  const { data } = await supabase.from("watch_files").select("storage_path").eq("id", fileId).single();
  if (data) await supabase.storage.from("watch-files").remove([data.storage_path]);
  const { error } = await supabase.from("watch_files").delete().eq("id", fileId);
  refresh(clientId);
  return fail(error);
}

/** Andy re-crops a photo: crop centre (0–100 %) and zoom (1–3). */
export async function saveCrop(clientId: string, fileId: string, x: number, y: number, zoom: number): Promise<Result> {
  const supabase = await db();
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
  const { error } = await supabase
    .from("watch_files")
    .update({ focus_x: Math.round(clamp(x, 0, 100)), focus_y: Math.round(clamp(y, 0, 100)), zoom: Math.round(clamp(zoom, 1, 3) * 100) / 100 })
    .eq("id", fileId)
    .eq("kind", "photo");
  refresh(clientId);
  return fail(error);
}

/** Andy swaps in a better photo (already uploaded to `newPath`); the old file is removed and the crop reset. */
export async function replacePhoto(clientId: string, fileId: string, newPath: string): Promise<Result> {
  const supabase = await db();
  const { data: old } = await supabase.from("watch_files").select("storage_path, watch_id").eq("id", fileId).single();
  if (!old) return { error: "Photo not found." };
  if (!newPath.startsWith(`${clientId}/${old.watch_id}/`)) return { error: "That photo is in the wrong folder." };
  const { error } = await supabase
    .from("watch_files")
    .update({ storage_path: newPath, focus_x: 50, focus_y: 50, zoom: 1 })
    .eq("id", fileId);
  if (error) return fail(error);
  await supabase.storage.from("watch-files").remove([old.storage_path]);
  refresh(clientId);
  return { error: null };
}

// ---------- Wishlist ----------
function wishFields(f: FormData) {
  const p = int(f, "priority");
  return {
    brand: text(f, "brand", 80) ?? "",
    model: text(f, "model", 120) ?? "",
    reference: text(f, "reference", 60),
    notes: text(f, "notes", 1000),
    target_budget: num(f, "target_budget"),
    priority: p && [1, 2, 3].includes(p) ? p : 2,
    queue_position: int(f, "queue_position"),
  };
}
export async function addWishlistItem(clientId: string, f: FormData): Promise<void> {
  const supabase = await db();
  const fields = wishFields(f);
  if (!fields.brand || !fields.model) return;
  await supabase.from("wishlist_items").insert({ client_id: clientId, ...fields });
  refresh(clientId);
}
export async function updateWishlistItem(clientId: string, id: string, f: FormData): Promise<void> {
  const supabase = await db();
  const fields = wishFields(f);
  if (!fields.brand || !fields.model) return;
  await supabase.from("wishlist_items").update(fields).eq("id", id);
  refresh(clientId);
}
export async function deleteWishlistItem(clientId: string, id: string): Promise<Result> {
  const supabase = await db();
  const { data: item } = await supabase.from("wishlist_items").select("photo_path").eq("id", id).single();
  const { error } = await supabase.from("wishlist_items").delete().eq("id", id);
  if (!error && item?.photo_path) await supabase.storage.from("wishlist-photos").remove([item.photo_path]);
  refresh(clientId);
  return fail(error);
}

export async function setWishlistPhoto(clientId: string, id: string, path: string | null): Promise<Result> {
  const supabase = await db();
  if (path && !path.startsWith(`${clientId}/${id}/`)) return { error: "Unexpected file location." };
  const { data: before } = await supabase.from("wishlist_items").select("photo_path").eq("id", id).single();
  const { error } = await supabase.from("wishlist_items").update({ photo_path: path }).eq("id", id);
  if (!error && before?.photo_path && before.photo_path !== path) await supabase.storage.from("wishlist-photos").remove([before.photo_path]);
  refresh(clientId);
  return fail(error);
}

// ---------- Recommendations ----------
export async function addRecommendation(clientId: string, photoPath: string | null, f: FormData): Promise<Result> {
  const supabase = await db();
  const description = text(f, "description", 300);
  const why = text(f, "why_note", 3000);
  if (!description || !why) return { error: "Please add a description and your note." };
  if (photoPath && !photoPath.startsWith(`${clientId}/`)) return { error: "Unexpected photo location." };
  const { error } = await supabase
    .from("recommendations")
    .insert({ client_id: clientId, description, price: num(f, "price"), why_note: why, photo_path: photoPath });
  refresh(clientId);
  if (error) return fail(error);
  const emailed = f.get("notify") === "on" ? await queueNotice(supabase, clientId, "recommendation") : false;
  return { error: null, emailed };
}

/** Email the client a discreet "something new" note, after the response, unless they've turned these off. */
async function queueNotice(supabase: Awaited<ReturnType<typeof createClient>>, clientId: string, kind: NoticeKind) {
  const { data: c } = await supabase.from("profiles").select("email, full_name, email_updates, archived_at").eq("id", clientId).single();
  if (!c?.email || !c.email_updates || c.archived_at) return false;
  after(() => sendClientNotice(c, kind));
  return true;
}
export async function deleteRecommendation(clientId: string, id: string): Promise<Result> {
  const supabase = await db();
  const { data } = await supabase.from("recommendations").select("photo_path").eq("id", id).single();
  if (data?.photo_path) await supabase.storage.from("recommendation-photos").remove([data.photo_path]);
  const { error } = await supabase.from("recommendations").delete().eq("id", id);
  refresh(clientId);
  return fail(error);
}

// ---------- Contact requests ----------
export async function setRequestStatus(clientId: string, id: string, status: string): Promise<void> {
  const supabase = await db();
  if (!["new", "in_progress", "closed"].includes(status)) return;
  await supabase.from("contact_requests").update({ status }).eq("id", id);
  refresh(clientId);
  revalidatePath("/admin/requests");
}

export async function setRequestStatusForm(clientId: string, id: string, f: FormData): Promise<void> {
  await setRequestStatus(clientId, id, String(f.get("status")));
}

// ---------- Bureau Twelve Intelligence ----------
/** Refresh one watch's AI estimate now (Andy waits for it). */
export async function refreshWatchEstimate(clientId: string, watchId: string): Promise<Result> {
  await requireAdmin();
  const r = await refreshEstimate(watchId);
  refresh(clientId);
  return r;
}

/** "13,500", "$13,500" or "13.5k". Null if it isn't clearly an amount. */
function parseMoney(raw: string) {
  const m = /^\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k?)$/i.exec(raw.trim());
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1);
  return n > 0 && n < 1e9 ? Math.round(n) : null;
}

/** `typed` hands back what was entered when it could not be saved, so nothing has to be retyped. */
export type ValueState = { error: string | null; saved: number; typed?: { low: string; high: string } };

/** Andy sets or corrects the market estimate the client sees. It replaces the automatic one until he refreshes it. */
export async function setMarketValue(clientId: string, watchId: string, prev: ValueState, f: FormData): Promise<ValueState> {
  const supabase = await db();
  const rawLow = String(f.get("low") ?? "").trim();
  const rawHigh = String(f.get("high") ?? "").trim();
  const no = (error: string): ValueState => ({ error, saved: 0, typed: { low: rawLow, high: rawHigh } });
  const from = parseMoney(rawLow);
  const to = rawHigh ? parseMoney(rawHigh) : from;
  if (from == null || to == null) return no("Please enter an amount in dollars, such as 13,500.");
  const [low, high] = from <= to ? [from, to] : [to, from];
  const { data, error: readError } = await supabase
    .from("market_estimates")
    .select("id, liquidity, time_to_sell, by_andy, created_at")
    .eq("watch_id", watchId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (readError) return no("Could not save the value. Please try again.");
  const last = data?.[0];
  const now = new Date().toISOString();
  const figures = { retail_estimate: (low + high) / 2, retail_low: low, retail_high: high, created_at: now };
  // A second go on the same day is a correction, not a new point in the watch's history.
  const { error } =
    last?.by_andy && last.created_at.slice(0, 10) === now.slice(0, 10)
      ? await supabase.from("market_estimates").update(figures).eq("id", last.id)
      : await supabase.from("market_estimates").insert({
          watch_id: watchId,
          ...figures,
          by_andy: true,
          liquidity: last?.liquidity ?? null,
          time_to_sell: last?.time_to_sell ?? null,
        });
  if (error) return no("Could not save the value. Please try again.");
  refresh(clientId);
  revalidatePath("/admin/values");
  return { error: null, saved: prev.saved + 1 };
}

/** Refresh a client's automatic estimates in the background. Values Andy set himself are left alone. */
export async function refreshClientEstimates(clientId: string): Promise<Result> {
  const supabase = await db();
  const { data } = await supabase.from("watches").select("id, market_estimates(*)").eq("client_id", clientId);
  const ids = (data ?? []).filter((w) => !latestEstimate(w.market_estimates as MarketEstimate[])?.by_andy).map((w) => w.id as string);
  after(async () => {
    for (const id of ids) await refreshEstimate(id);
  });
  return { error: null };
}

/** Andy's cash offer on a watch. Empty amount removes the offer. */
export async function saveCashOffer(clientId: string, watchId: string, f: FormData): Promise<void> {
  const supabase = await db();
  const amount = num(f, "amount");
  if (amount == null) {
    await supabase.from("cash_offers").delete().eq("watch_id", watchId);
  } else if (amount >= 0) {
    const { data: before } = await supabase.from("cash_offers").select("amount, show_to_client").eq("watch_id", watchId).maybeSingle();
    const show = f.get("show_to_client") === "on";
    // Email only when an offer newly becomes visible or its amount changes while visible.
    const news = show && (!before?.show_to_client || Number(before.amount) !== amount);
    if (news && f.get("notify") === "on") await queueNotice(supabase, clientId, "cash_offer");
    await supabase.from("cash_offers").upsert({
      watch_id: watchId,
      amount,
      note: text(f, "note", 600),
      show_to_client: f.get("show_to_client") === "on",
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(String(f.get("expires_on") ?? "")) ? String(f.get("expires_on")) : null,
    }, { onConflict: "watch_id" });
  }
  refresh(clientId);
}

/** Andy's optional note shown to the client under the market estimate. Empty clears it. */
export async function saveWatchNote(clientId: string, watchId: string, f: FormData): Promise<void> {
  const supabase = await db();
  const note = text(f, "andy_note", 300);
  if (!note) await supabase.from("watch_notes").delete().eq("watch_id", watchId);
  else await supabase.from("watch_notes").upsert({ watch_id: watchId, note }, { onConflict: "watch_id" });
  refresh(clientId);
}

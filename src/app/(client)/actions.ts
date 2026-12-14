"use server";

import { revalidatePath } from "next/cache";
import { requireClient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SIGNAL_LABEL, type Signal } from "@/lib/types";

/** Client sets keep / open to offers / would trade on one of their own watches. */
export async function setSignal(watchId: string, status: Signal) {
  await requireClient();
  if (!(status in SIGNAL_LABEL)) return { error: "Unknown choice." };
  const supabase = await createClient();
  // Privacy rules in the database reject this unless the watch is theirs.
  const { error } = await supabase.from("signals").upsert({ watch_id: watchId, status }, { onConflict: "watch_id" });
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath("/");
  return { error: null };
}

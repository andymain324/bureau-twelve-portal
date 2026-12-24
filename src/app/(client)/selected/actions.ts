"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireClient } from "@/lib/auth";
import { alertAndy } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import type { RecResponse } from "@/lib/types";

/** Client answers Interested or Pass. The database only lets them change the response field. */
export async function respondToRecommendation(id: string, response: RecResponse) {
  const me = await requireClient();
  if (response !== "interested" && response !== "pass") return { error: "Unknown choice." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("recommendations")
    .update({ response }, { count: "exact" })
    .eq("id", id);
  if (error || count === 0) return { error: "Could not save. Please try again." };
  if (response === "interested") after(() => alertAndy(me.full_name || me.email, "is interested in a piece you selected"));
  revalidatePath("/selected");
  revalidatePath("/");
  return { error: null };
}

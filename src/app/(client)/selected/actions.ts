"use server";

import { revalidatePath } from "next/cache";
import { requireClient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { RecResponse } from "@/lib/types";

/** Client answers Interested or Pass. The database only lets them change the response field. */
export async function respondToRecommendation(id: string, response: RecResponse) {
  await requireClient();
  if (response !== "interested" && response !== "pass") return { error: "Unknown choice." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("recommendations")
    .update({ response }, { count: "exact" })
    .eq("id", id);
  if (error || count === 0) return { error: "Could not save. Please try again." };
  revalidatePath("/selected");
  revalidatePath("/");
  return { error: null };
}

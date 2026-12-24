"use server";

import { revalidatePath } from "next/cache";
import { requireClient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** The client has seen these milestones: don't announce them again. The database only marks their own. */
export async function closeMilestones(ids: string[]): Promise<void> {
  await requireClient();
  const supabase = await createClient();
  await supabase.rpc("mark_milestones_seen", { p_ids: ids });
  revalidatePath("/");
}

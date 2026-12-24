"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireClient } from "@/lib/auth";
import { alertAndy } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";

const SET_UP = "I’d like you to set up my collection for me. I’ll send you my list of watches.";

/** The first-visit guide has been finished or skipped: don't show it again. */
export async function finishWelcome(): Promise<void> {
  const me = await requireClient();
  if (me.welcomed_at) return;
  const supabase = await createClient();
  await supabase.from("profiles").update({ welcomed_at: new Date().toISOString() }).eq("id", me.id);
  revalidatePath("/", "layout");
}

/** "I'd rather Andy did it for me": files one request (asking twice doesn't file two). */
export async function askAndyToSetUp(): Promise<{ error: string | null }> {
  const me = await requireClient();
  const supabase = await createClient();
  const { data: open } = await supabase.from("contact_requests").select("id").eq("message", SET_UP).neq("status", "closed").limit(1);
  if (open?.length) return { error: null };
  const { error } = await supabase.from("contact_requests").insert({ type: "question", message: SET_UP });
  if (error) return { error: "Could not send. Please try again." };
  after(() => alertAndy(me.full_name || me.email, "would like you to set up their collection"));
  revalidatePath("/", "layout");
  return { error: null };
}

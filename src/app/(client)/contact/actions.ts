"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireClient } from "@/lib/auth";
import { alertAndy } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import type { ContactType } from "@/lib/types";

export type ContactState = { error: string | null; sent: ContactType | null };

const CLIENT_TYPES: ContactType[] = ["question", "cash_offer", "trade"];

export async function sendContactRequest(_prev: ContactState, form: FormData): Promise<ContactState> {
  const profile = await requireClient();
  const type = String(form.get("type")) as ContactType;
  const message = String(form.get("message") ?? "").trim();
  const watchId = String(form.get("watch_id") ?? "") || null;
  if (!CLIENT_TYPES.includes(type)) return { error: "Please choose what you'd like to do.", sent: null };
  if (!message) return { error: "Please add a short message for Andy.", sent: null };
  if (message.length > 5000) return { error: "That message is a little long. Please shorten it.", sent: null };

  const supabase = await createClient();
  // The database checks the watch belongs to this client and forces status to "new".
  const { error } = await supabase
    .from("contact_requests")
    .insert({ client_id: profile.id, type, message, watch_id: type === "question" ? null : watchId });
  if (error) return { error: "Could not send. Please try again.", sent: null };
  after(() =>
    alertAndy(profile.full_name || profile.email, type === "question" ? "sent you a question" : type === "trade" ? "would like to discuss a trade" : "asked for a cash offer"),
  );
  revalidatePath("/contact");
  revalidatePath("/");
  return { error: null, sent: type };
}

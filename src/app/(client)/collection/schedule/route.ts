import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { buildSchedule, pdfResponse } from "@/lib/schedule-pdf";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** The signed-in client's own Collection Schedule (PDF). No serial numbers on the client copy. */
export async function GET(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "client" || profile.archived_at) return NextResponse.redirect(new URL("/login", request.url));
  const bytes = await buildSchedule(await createClient(), profile, { withSerials: false });
  return pdfResponse(bytes, profile.full_name || "client");
}

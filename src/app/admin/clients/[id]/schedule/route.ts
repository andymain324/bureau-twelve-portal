import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { buildSchedule, pdfResponse } from "@/lib/schedule-pdf";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const runtime = "nodejs";

/** Andy's copy of a client's Collection Schedule. ?serials=1 adds serial numbers (admin-only data). */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await getCurrentProfile();
  if (!me || me.role !== "admin") return NextResponse.redirect(new URL("/login", request.url));
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("profiles").select("*").eq("id", id).single();
  if (!client) return new NextResponse("Client not found", { status: 404 });
  const withSerials = new URL(request.url).searchParams.get("serials") === "1";
  const bytes = await buildSchedule(supabase, client as Profile, { withSerials });
  return pdfResponse(bytes, (client as Profile).full_name || "client");
}

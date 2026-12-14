"use client";

import { createBrowserClient } from "@supabase/ssr";

/** Supabase client in the browser, used only for uploading files straight to private storage. */
export function createBrowserSupabase() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
}

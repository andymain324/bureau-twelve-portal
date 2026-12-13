import type { SupabaseClient } from "@supabase/supabase-js";
import type { Valuation, WatchWithDetails } from "@/lib/types";

export const WATCH_SELECT = "*, valuations(*), watch_files(*), signals(status)";

/** Oldest to newest. */
export function sortedValuations(v: Valuation[]) {
  return [...v].sort((a, b) => a.valued_on.localeCompare(b.valued_on));
}
export function latestValuation(v: Valuation[]) {
  const s = sortedValuations(v);
  return s[s.length - 1] ?? null;
}
export function collectionTotal(watches: WatchWithDetails[]) {
  let total = 0;
  let asOf: string | null = null;
  for (const w of watches) {
    const l = latestValuation(w.valuations);
    if (!l) continue;
    total += Number(l.estimated_value);
    if (!asOf || l.valued_on > asOf) asOf = l.valued_on;
  }
  return { total, asOf };
}

/** Short-lived private links (1 hour) for photos and documents. Storage rules check ownership. */
export async function signFileUrls(supabase: SupabaseClient, paths: string[], bucket = "watch-files") {
  const map = new Map<string, string>();
  if (paths.length === 0) return map;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(paths, 3600);
  data?.forEach((d) => {
    if (d.signedUrl && d.path) map.set(d.path, d.signedUrl);
  });
  return map;
}

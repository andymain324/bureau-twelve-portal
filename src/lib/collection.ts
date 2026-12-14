import type { SupabaseClient } from "@supabase/supabase-js";
import type { MarketEstimate, Valuation, WatchWithDetails } from "@/lib/types";

export const WATCH_SELECT =
  "*, valuations(*), watch_files(*), signals(status), market_estimates(id, retail_estimate, retail_low, retail_high, summary, sources, created_at), cash_offers(amount, note, show_to_client, updated_at)";

/** Newest Bureau Twelve Intelligence estimate, if any. */
export function latestEstimate(e: MarketEstimate[] | null | undefined) {
  return [...(e ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
}

/** The figure a watch counts at: Andy's own valuation first, else the AI retail estimate. */
export function currentValue(w: Pick<WatchWithDetails, "valuations"> & { market_estimates?: MarketEstimate[] }) {
  const v = latestValuation(w.valuations);
  if (v) return { value: Number(v.estimated_value), date: v.valued_on, source: "andy" as const };
  const e = latestEstimate(w.market_estimates);
  if (e?.retail_estimate != null) return { value: Number(e.retail_estimate), date: e.created_at.slice(0, 10), source: "ai" as const };
  return null;
}

/** Oldest to newest. */
export function sortedValuations(v: Valuation[]) {
  return [...v].sort((a, b) => a.valued_on.localeCompare(b.valued_on));
}
export function latestValuation(v: Valuation[]) {
  const s = sortedValuations(v);
  return s[s.length - 1] ?? null;
}
export function collectionTotal(watches: (Pick<WatchWithDetails, "valuations"> & { market_estimates?: MarketEstimate[] })[]) {
  let total = 0;
  let asOf: string | null = null;
  let includesAi = false;
  for (const w of watches) {
    const c = currentValue(w);
    if (!c) continue;
    total += c.value;
    if (c.source === "ai") includesAi = true;
    if (!asOf || c.date > asOf) asOf = c.date;
  }
  return { total, asOf, includesAi };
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

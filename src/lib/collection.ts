import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDate } from "@/lib/format";
import type { MarketEstimate, Valuation } from "@/lib/types";

export const WATCH_SELECT =
  "*, valuations(*), watch_files(*), signals(status), market_estimates(id, retail_estimate, retail_low, retail_high, summary, sources, liquidity, time_to_sell, by_andy, created_at), cash_offers(amount, note, show_to_client, expires_on, updated_at), watch_notes(note)";

/** The estimate that counts now: the newest one with a figure, else the newest of any kind. */
export function latestEstimate(e: MarketEstimate[] | null | undefined) {
  const newest = [...(e ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return newest.find((x) => x.retail_estimate != null || (x.retail_low != null && x.retail_high != null)) ?? newest[0] ?? null;
}

/** Andy's cash offer if he has chosen to show it and it has not expired. */
/** Andy's crop settings for a photo, in the shape WatchFrame takes. */
export function photoCrop(f: { focus_x?: number | null; focus_y?: number | null; zoom?: number | null } | undefined) {
  return { focus: { x: f?.focus_x ?? 50, y: f?.focus_y ?? 50 }, zoom: Number(f?.zoom ?? 1) };
}

export function liveOffer(o: { amount: number; show_to_client: boolean; expires_on: string | null; note: string | null } | null | undefined) {
  if (!o || !o.show_to_client) return null;
  if (o.expires_on && o.expires_on < new Date().toISOString().slice(0, 10)) return null;
  return o;
}

/** The Bureau Twelve Market Estimate for a watch: a retail range, its midpoint and date. */
export function marketEstimate(w: { market_estimates?: MarketEstimate[] }) {
  const e = latestEstimate(w.market_estimates);
  if (!e) return null;
  const mid = e.retail_estimate ?? (e.retail_low != null && e.retail_high != null ? (Number(e.retail_low) + Number(e.retail_high)) / 2 : null);
  const low = e.retail_low ?? mid;
  const high = e.retail_high ?? mid;
  if (low == null || high == null) return null;
  return { low: Number(low), high: Number(high), mid: (Number(low) + Number(high)) / 2, date: e.created_at.slice(0, 10), estimate: e };
}

/** Estimate midpoints, oldest first (for "Value over time"). Only the run since the value last changed hands
 *  between automatic and Andy: his correcting a number is not the market moving. */
export function estimateHistory(estimates: MarketEstimate[] | null | undefined) {
  const points = [...(estimates ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((e) => {
      const lo = e.retail_low ?? e.retail_estimate;
      const hi = e.retail_high ?? e.retail_estimate;
      return lo != null && hi != null ? { date: e.created_at.slice(0, 10), mid: (Number(lo) + Number(hi)) / 2, byAndy: e.by_andy } : null;
    })
    .filter((p): p is { date: string; mid: number; byAndy: boolean } => p != null && p.mid > 0);
  const source = points.at(-1)?.byAndy;
  return points.slice(points.findLastIndex((p) => p.byAndy !== source) + 1);
}

/** Estimated collection value: sum of market-estimate midpoints, with how many pieces it covers. */
export function estimatedTotal(watches: { market_estimates?: MarketEstimate[] }[]) {
  let total = 0;
  let counted = 0;
  let asOf: string | null = null;
  for (const w of watches) {
    const m = marketEstimate(w);
    if (!m) continue;
    total += m.mid;
    counted += 1;
    if (!asOf || m.date > asOf) asOf = m.date;
  }
  return { total, counted, of: watches.length, asOf };
}

/** The line under the collection total: what it adds up, and what is still to come. */
export function totalBasis({ counted, of, asOf }: { counted: number; of: number; asOf: string | null }) {
  const pieces = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;
  if (counted === 0) return `Your ${of === 1 ? "piece is" : `${of} pieces are`} being valued. The total will appear here.`;
  const waiting = of - counted;
  if (waiting > 0)
    return `The midpoint of each market estimate, added together for ${counted} of your ${pieces(of)}. ${waiting === 1 ? "One more is" : `${waiting} more are`} being valued and will be added here.`;
  return `The midpoint of ${of === 1 ? "its market estimate" : `each market estimate, added together for your ${pieces(of)}`}.${asOf ? ` Updated ${formatDate(asOf)}.` : ""}`;
}

/** "$21,500–$27,000", compact for tight spaces when asked. */
export function formatRange(low: number, high: number, compact = false) {
  const f = (n: number) =>
    compact && n >= 1000 ? `$${(Math.round(n / 100) / 10).toString().replace(/\.0$/, "")}k` : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
  return low === high ? f(low) : `${f(low)}–${f(high)}`;
}

/** Oldest to newest. */
export function sortedValuations(v: Valuation[]) {
  return [...v].sort((a, b) => a.valued_on.localeCompare(b.valued_on));
}
export function latestValuation(v: Valuation[]) {
  const s = sortedValuations(v);
  return s[s.length - 1] ?? null;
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

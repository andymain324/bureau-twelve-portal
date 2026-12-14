import "server-only";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { aiConfigured, estimateWatch, type WatchForEstimate } from "@/lib/ai";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Estimates are written by the server only, through database functions that
// require CRON_SECRET (kept in Vercel, never sent to a browser). No user
// session and no service-role key involved.

/** Days before an estimate is considered stale and refreshed by the schedule. */
export const REFRESH_DAYS = Number(process.env.ESTIMATE_REFRESH_DAYS) || 30;

const secret = () => (process.env.CRON_SECRET ?? "").trim();
export const estimatesConfigured = () => aiConfigured() && secret().length >= 32;

/** Names (never values) of the settings still missing, for Andy's admin screen. */
function missingSetup() {
  const missing: string[] = [];
  if (!aiConfigured()) {
    // Names only (never values): reveals a stray space or a near-miss name.
    const similar = Object.keys(process.env).filter((k) => /anthropic|api_?key/i.test(k));
    const hasEmpty = process.env.ANTHROPIC_API_KEY !== undefined;
    missing.push(
      "ANTHROPIC_API_KEY" +
        (hasEmpty ? " (it exists but is empty)" : "") +
        (similar.length ? ` [similar names this deployment sees: ${similar.map((k) => JSON.stringify(k)).join(", ")}]` : " [no similar names found]"),
    );
  }
  if (!secret()) missing.push("CRON_SECRET");
  else if (secret().length < 32) missing.push("CRON_SECRET (looks too short; copy the whole value)");
  return missing.join(" and ");
}

function serverDb() {
  return createPlainClient(supabaseUrl(), supabaseKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}

type QueueRow = WatchForEstimate & { watch_id: string };

/** Estimate one watch now and save it. Callers must check the person may act on this watch first. */
export async function refreshEstimate(watchId: string): Promise<{ error: string | null }> {
  if (!estimatesConfigured())
    return { error: `Bureau Twelve Intelligence is not switched on yet. Missing in Vercel for this deployment: ${missingSetup()}.` };
  const db = serverDb();
  const { data, error } = await db.rpc("estimate_watch", { p_secret: secret(), p_watch_id: watchId });
  const w = (data as QueueRow[] | null)?.[0];
  if (error || !w) return { error: "Watch not found." };
  return saveEstimate(db, w);
}

async function saveEstimate(db: ReturnType<typeof serverDb>, w: QueueRow) {
  try {
    const e = await estimateWatch(w);
    const { error } = await db.rpc("record_market_estimate", {
      p_secret: secret(),
      p_watch_id: w.watch_id,
      p_retail: e.retail.estimate,
      p_retail_low: e.retail.low,
      p_retail_high: e.retail.high,
      p_trade: e.trade.estimate,
      p_trade_low: e.trade.low,
      p_trade_high: e.trade.high,
      p_summary: e.summary,
      p_trade_note: e.trade_note,
      p_sources: e.sources,
      p_model: e.model,
      p_liquidity: e.liquidity,
      p_time_to_sell: e.time_to_sell,
    });
    return { error: error ? "Could not save the estimate." : null };
  } catch (err) {
    console.error("estimate failed", w.watch_id, err);
    return { error: "The estimate could not be prepared just now. Please try again later." };
  }
}

/** Scheduled run: refresh the stalest watches, a few at a time. */
export async function refreshDueEstimates(limit = 6, concurrency = 3) {
  if (!estimatesConfigured()) return { done: 0, failed: 0, skipped: "not configured" };
  const db = serverDb();
  const { data, error } = await db.rpc("estimate_queue", { p_secret: secret(), p_days: REFRESH_DAYS, p_limit: limit });
  if (error) throw new Error("queue: " + error.message);
  const queue = [...((data as QueueRow[]) ?? [])];
  let done = 0;
  let failed = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let w = queue.shift(); w; w = queue.shift()) {
        const r = await saveEstimate(db, w);
        if (r.error) failed++;
        else done++;
      }
    }),
  );
  return { done, failed };
}

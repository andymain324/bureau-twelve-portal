import { formatDate, formatMoney } from "@/lib/format";
import { CashOfferButton } from "@/components/CashOfferButton";
import { estimateHistory, formatRange, liveOffer, marketEstimate } from "@/lib/collection";
import { Sparkline } from "@/components/Sparkline";
import { LIQUIDITY_LABEL, type CashOffer, type MarketEstimate, type TradeEstimate } from "@/lib/types";

export const AI_DISCLAIMER = "Automated estimate from public market data, refreshed monthly. Indicative only, not an offer.";
export const ANDY_DISCLAIMER = "Valued personally by Andy. Indicative only, not an offer.";

const range = (lo: number | null, hi: number | null) =>
  lo != null && hi != null ? `${formatMoney(lo)} – ${formatMoney(hi)}` : null;

function Sources({ e }: { e: MarketEstimate }) {
  if (!e.sources?.length) return null;
  return (
    <details className="mt-2 text-xs text-ink-soft">
      <summary className="cursor-pointer list-none hover:text-ink">Sources ({e.sources.length})</summary>
      <ul className="mt-2 space-y-1">
        {e.sources.map((s) => (
          <li key={s.url} className="truncate">
            <a href={s.url} target="_blank" rel="noreferrer noopener" className="border-b border-brass-400/40 hover:border-brass-500">
              {s.title || s.url}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Client view (1 of 2): the Bureau Twelve Market Estimate. A conservative RETAIL range, never a single point. */
export function MarketEstimateBlock({
  estimate,
  andyNote,
  history,
}: {
  estimate: MarketEstimate | null;
  andyNote?: string | null;
  /** All estimates for this watch: shows how the value has moved once there are two or more. */
  history?: MarketEstimate[];
}) {
  const hasRange = estimate && estimate.retail_low != null && estimate.retail_high != null;
  return (
    <section>
      <div className="eyebrow">Bureau Twelve Market Estimate</div>
      <div className="mt-1 text-[0.75rem] text-ink-soft">Retail · what a collector would pay</div>
      {hasRange ? (
        <div className="mt-3 font-serif text-[1.7rem] leading-tight tabular-nums text-ink">
          {formatRange(Number(estimate.retail_low), Number(estimate.retail_high))}
        </div>
      ) : (
        <div className="mt-3 font-serif text-xl italic text-ink-soft">Estimate to come</div>
      )}
      {estimate && (estimate.liquidity || estimate.time_to_sell) && (
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-ink-soft">
          {estimate.liquidity && (
            <div className="flex gap-1.5">
              <dt>Liquidity</dt>
              <dd className="text-ink">{LIQUIDITY_LABEL[estimate.liquidity]}</dd>
            </div>
          )}
          {estimate.time_to_sell && (
            <div className="flex gap-1.5">
              <dt>Typical time to sell</dt>
              <dd className="text-ink">{estimate.time_to_sell}</dd>
            </div>
          )}
        </dl>
      )}
      {history && <ValueOverTime estimates={history} />}
      {estimate?.summary && <p className="mt-3 max-w-prose font-serif text-[0.95rem] leading-relaxed italic text-ink-soft">{estimate.summary}</p>}
      {andyNote && (
        <p className="mt-3 border-l-2 border-brass-400/70 pl-3 text-sm text-ink">
          <span className="eyebrow mr-2">Andy&rsquo;s note</span>
          {andyNote}
        </p>
      )}
      <p className="mt-4 text-[0.72rem] leading-relaxed text-ink-soft">
        {hasRange ? (
          <>
            Updated {formatDate(estimate.created_at.slice(0, 10))}. {estimate.by_andy ? ANDY_DISCLAIMER : AI_DISCLAIMER}
          </>
        ) : (
          "This piece is being valued. Its estimate will appear here."
        )}
      </p>
    </section>
  );
}

/** "Value over time": a small line of estimate midpoints and the change since the first one. */
function ValueOverTime({ estimates }: { estimates: MarketEstimate[] }) {
  const h = estimateHistory(estimates);
  if (h.length < 2) return null;
  const first = h[0];
  const last = h[h.length - 1];
  const pct = ((last.mid - first.mid) / first.mid) * 100;
  const since = new Date(`${first.date}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const change =
    Math.abs(pct) < 0.5 ? `Steady since ${since}` : `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}% since ${since}`;
  return (
    <div className="mt-4 flex items-center gap-4">
      <Sparkline values={h.map((p) => p.mid)} width={120} height={32} label={`Estimated value over time: ${change}`} />
      <div className="text-xs text-ink-soft">
        <div className="eyebrow !text-[0.7rem]">Value over time</div>
        <div className="mt-0.5 text-ink">{change}</div>
      </div>
    </div>
  );
}

/** Client view (2 of 2): Andy's Cash Offer, the price of immediacy. Or a way to ask for one. */
export function CashOfferPanel({
  watchId,
  offer,
  timeToSell,
  requested,
}: {
  watchId: string;
  offer: CashOffer | null;
  timeToSell?: string | null;
  requested?: boolean;
}) {
  const live = liveOffer(offer);
  if (!live)
    return (
      <section className="border hairline bg-cream-100/60 p-6">
        <div className="eyebrow">Andy&rsquo;s Cash Offer</div>
        <p className="mt-3 font-serif text-lg leading-snug text-ink">A firm number, paid immediately.</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          No listing, no fees, no waiting for a buyer. Andy will look at this piece and post an offer here.
        </p>
        <div className="mt-5">
          <CashOfferButton watchId={watchId} pending={requested} />
        </div>
      </section>
    );
  return (
    <section className="bg-forest-950 p-6 text-cream-50">
      <div className="text-[0.72rem] tracking-[0.18em] uppercase text-brass-300">Andy&rsquo;s Cash Offer</div>
      <div className="mt-3 font-serif text-[2rem] leading-none tabular-nums">{formatMoney(live.amount)}</div>
      <p className="mt-2 text-sm text-brass-300">Paid immediately. No fees, no waiting.</p>
      <ul className="mt-4 space-y-1.5 border-t border-brass-400/25 pt-4 text-xs leading-relaxed text-cream-50/75">
        <li>Arranged privately with Andy, with funds the same day you hand it over.</li>
        <li>
          For comparison, a private sale at the market estimate typically takes {timeToSell ?? "months"}, and selling fees of 5–15% are common.
        </li>
        {live.expires_on && <li>Offer valid until {formatDate(live.expires_on)}.</li>}
      </ul>
      {live.note && <p className="mt-4 font-serif text-[0.95rem] italic text-cream-50/85">&ldquo;{live.note}&rdquo; <span className="ml-1 text-[0.72rem] not-italic tracking-[0.18em] uppercase text-brass-300">Andy</span></p>}
      <div className="mt-5">
        <CashOfferButton watchId={watchId} proceed dark pending={requested} />
      </div>
    </section>
  );
}

/** Admin view: retail and trade side by side. */
export function AdminIntelligence({ estimate, trade }: { estimate: MarketEstimate | null; trade: TradeEstimate | null }) {
  if (!estimate) return <p className="text-sm text-ink-soft">No estimate yet.</p>;
  const m = marketEstimate({ market_estimates: [estimate] });
  return (
    <div className="space-y-3 text-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="eyebrow">{estimate.by_andy ? "Your value" : "Automatic estimate"} · client sees this</div>
          <div className="mt-1 font-serif text-xl tabular-nums">{m ? formatRange(m.low, m.high) : "No figure found"}</div>
          {m && <div className="text-xs text-ink-soft">Counts as {formatMoney(m.mid)} in their total</div>}
        </div>
        <div>
          <div className="eyebrow">Trade / dealer · you only</div>
          <div className="mt-1 font-serif text-xl tabular-nums">{trade?.trade_estimate != null ? formatMoney(trade.trade_estimate) : "Not available"}</div>
          <div className="text-xs text-ink-soft">{range(trade?.trade_low ?? null, trade?.trade_high ?? null)}</div>
        </div>
      </div>
      {(estimate.liquidity || estimate.time_to_sell) && (
        <p className="text-xs text-ink-soft">
          {estimate.liquidity && <>Liquidity: {LIQUIDITY_LABEL[estimate.liquidity]}</>}
          {estimate.liquidity && estimate.time_to_sell && " · "}
          {estimate.time_to_sell && <>Typical time to sell: {estimate.time_to_sell}</>}
        </p>
      )}
      {estimate.summary && <p className="font-serif italic text-ink-soft">{estimate.summary}</p>}
      {trade?.trade_note && <p className="text-ink-soft"><span className="eyebrow">Trade note · </span>{trade.trade_note}</p>}
      <p className="text-[0.75rem] text-ink-soft">{estimate.by_andy
          ? `Set by you ${formatDate(estimate.created_at.slice(0, 10))}. It stays until you change it; the monthly refresh leaves it alone.`
          : `Updated ${formatDate(estimate.created_at.slice(0, 10))}, refreshed monthly until you set a value yourself.`}</p>
      <Sources e={estimate} />
    </div>
  );
}

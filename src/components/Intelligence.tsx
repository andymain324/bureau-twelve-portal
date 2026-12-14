import { formatDate, formatMoney } from "@/lib/format";
import type { CashOffer, MarketEstimate, TradeEstimate } from "@/lib/types";

export const AI_DISCLAIMER = "AI-assisted estimate from public market data. It may contain errors and is not an offer.";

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

/** Client view: retail estimate only, clearly labelled. */
export function IntelligenceBlock({ estimate }: { estimate: MarketEstimate | null }) {
  if (!estimate) return null;
  const r = range(estimate.retail_low, estimate.retail_high);
  return (
    <section className="border-l-2 border-brass-400/60 pl-5">
      <div className="eyebrow">Bureau Twelve Intelligence</div>
      {estimate.retail_estimate == null ? (
        <p className="mt-2 text-sm text-ink-soft">Not enough market data for an estimate yet.</p>
      ) : (
        <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-xs text-ink-soft">Retail market estimate</span>
          <span className="font-serif text-2xl tabular-nums text-ink">{formatMoney(estimate.retail_estimate)}</span>
          {r && <span className="text-xs text-ink-soft">range {r}</span>}
        </div>
      )}
      {estimate.summary && <p className="mt-2 font-serif text-[0.95rem] italic text-ink-soft">{estimate.summary}</p>}
      <p className="mt-2 text-[0.7rem] text-ink-soft/80">
        Updated {formatDate(estimate.created_at.slice(0, 10))}. {AI_DISCLAIMER}
      </p>
      <Sources e={estimate} />
    </section>
  );
}

/** Client view of a cash offer Andy chose to show. */
export function CashOfferBlock({ offer }: { offer: CashOffer | null }) {
  if (!offer || !offer.show_to_client) return null;
  return (
    <section className="bg-forest-900 px-5 py-4 text-cream-50">
      <div className="text-[0.62rem] tracking-[0.25em] uppercase text-brass-300">Andy&rsquo;s cash offer</div>
      <div className="mt-1 font-serif text-2xl tabular-nums">{formatMoney(offer.amount)}</div>
      {offer.note && <p className="mt-1 text-sm text-cream-50/80">{offer.note}</p>}
      <a href="/contact" className="mt-3 inline-block text-[0.62rem] tracking-[0.22em] uppercase text-brass-300 hover:text-cream-50">
        Discuss with Andy →
      </a>
    </section>
  );
}

/** Admin view: retail and trade side by side. */
export function AdminIntelligence({ estimate, trade }: { estimate: MarketEstimate | null; trade: TradeEstimate | null }) {
  if (!estimate) return <p className="text-sm text-ink-soft">No estimate yet.</p>;
  return (
    <div className="space-y-3 text-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="eyebrow">Retail market · client sees</div>
          <div className="mt-1 font-serif text-xl tabular-nums">{formatMoney(estimate.retail_estimate)}</div>
          <div className="text-xs text-ink-soft">{range(estimate.retail_low, estimate.retail_high)}</div>
        </div>
        <div>
          <div className="eyebrow">Trade / dealer · you only</div>
          <div className="mt-1 font-serif text-xl tabular-nums">{formatMoney(trade?.trade_estimate)}</div>
          <div className="text-xs text-ink-soft">{range(trade?.trade_low ?? null, trade?.trade_high ?? null)}</div>
        </div>
      </div>
      {estimate.summary && <p className="font-serif italic text-ink-soft">{estimate.summary}</p>}
      {trade?.trade_note && <p className="text-ink-soft"><span className="eyebrow">Trade note · </span>{trade.trade_note}</p>}
      <p className="text-[0.7rem] text-ink-soft/80">Updated {formatDate(estimate.created_at.slice(0, 10))}. {AI_DISCLAIMER}</p>
      <Sources e={estimate} />
    </div>
  );
}

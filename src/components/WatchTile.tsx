import Link from "next/link";
import { WatchFrame } from "@/components/WatchFrame";
import { formatRange, liveOffer, marketEstimate, photoCrop } from "@/lib/collection";
import { formatMoney } from "@/lib/format";
import { LIQUIDITY_LABEL, type WatchWithDetails } from "@/lib/types";

/** Compact grid tile for My Collection: photo, name, estimate range, live cash offer.
 *  Opens the full card in list view. */
export function WatchTile({ watch, urls }: { watch: WatchWithDetails; urls: Map<string, string> }) {
  const photo = watch.watch_files.find((f) => f.kind === "photo" && urls.get(f.storage_path));
  const crop = photoCrop(photo);
  const m = marketEstimate(watch);
  const offer = liveOffer(watch.cash_offers);
  const liquidity = m?.estimate.liquidity ? LIQUIDITY_LABEL[m.estimate.liquidity] : null;

  return (
    <Link href={`/collection?view=list#watch-${watch.id}`} className="group flex h-full flex-col border hairline bg-cream-50 transition hover:border-brass-400">
      <div className="bg-cream-100/70 p-3 sm:p-5">
        <WatchFrame
          src={photo ? urls.get(photo.storage_path) : null}
          alt={`${watch.brand} ${watch.model}`}
          focus={crop.focus}
          zoom={crop.zoom}
          className={photo ? "" : "mx-auto max-w-[42%] opacity-90"}
        />
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-6">
        <div className="eyebrow">{watch.brand}</div>
        <h2 className="mt-1 font-serif text-lg leading-snug text-ink sm:text-xl">{watch.model}</h2>
        <p className="mt-1 text-xs [overflow-wrap:anywhere] text-ink-soft">{[watch.reference && `Ref. ${watch.reference}`, watch.year].filter(Boolean).join(" · ")}</p>

        <div className="mt-5 border-t hairline pt-4">
          <div className="text-[0.7rem] tracking-[0.2em] uppercase text-brass-600">Market estimate · retail</div>
          {m ? (
            <div className="mt-1 font-serif text-base tabular-nums text-ink sm:text-lg">{formatRange(m.low, m.high)}</div>
          ) : (
            <div className="mt-1 font-serif text-base italic text-ink-soft">Estimate to come</div>
          )}
          {(liquidity || m?.estimate.time_to_sell) && (
            <div className="mt-1 text-xs text-ink-soft">
              {[liquidity, m?.estimate.time_to_sell && `typically ${m.estimate.time_to_sell} to sell`].filter(Boolean).join(" · ")}
            </div>
          )}
        </div>

        {offer && (
          <div className="mt-4 bg-forest-950 px-4 py-3 text-cream-50">
            <div className="text-[0.7rem] tracking-[0.2em] uppercase text-brass-300">Andy&rsquo;s cash offer</div>
            <div className="mt-0.5 font-serif text-lg tabular-nums">{formatMoney(offer.amount)}</div>
          </div>
        )}

        <span className="mt-auto pt-5 text-[0.7rem] tracking-[0.18em] uppercase text-brass-600 group-hover:text-ink">View details</span>
      </div>
    </Link>
  );
}

import { SignalSelector } from "@/components/SignalSelector";
import { Sparkline } from "@/components/Sparkline";
import { OwnWatchTools } from "@/components/OwnWatchTools";
import { WatchPlaceholder } from "@/components/WatchPlaceholder";
import { CashOfferBlock, IntelligenceBlock } from "@/components/Intelligence";
import { currentValue, latestEstimate, sortedValuations } from "@/lib/collection";
import { formatDate, formatMoney } from "@/lib/format";
import type { WatchWithDetails } from "@/lib/types";

export function WatchCard({
  watch,
  urls,
  signalEditable = true,
  clientId,
}: {
  watch: WatchWithDetails;
  urls: Map<string, string>;
  signalEditable?: boolean;
  /** When set, the viewing client gets their own add-photo / edit tools. */
  clientId?: string;
}) {
  const history = sortedValuations(watch.valuations);
  const current = currentValue(watch);
  const estimate = latestEstimate(watch.market_estimates);
  const photos = watch.watch_files.filter((f) => f.kind === "photo");
  const documents = watch.watch_files.filter((f) => f.kind === "document");
  const cover = photos.map((p) => urls.get(p.storage_path)).find(Boolean);
  const title = `${watch.brand} ${watch.model}`;

  return (
    <article className="grid border hairline bg-cream-50 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="aspect-square md:aspect-auto md:min-h-[22rem]">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt={title} className="h-full w-full object-cover" />
        ) : (
          <WatchPlaceholder label={title} />
        )}
      </div>

      <div className="flex flex-col gap-8 p-8 lg:p-10">
        <header>
          <div className="eyebrow">
            {watch.brand}
            {watch.added_by_client && <span className="text-ink-soft/70"> · Added by you</span>}
          </div>
          <h2 className="mt-1 text-3xl text-ink">{watch.model}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {[watch.reference && `Ref. ${watch.reference}`, watch.year, watch.condition, watch.includes].filter(Boolean).join(" · ")}
          </p>
          {watch.specs && <p className="mt-1 text-xs text-ink-soft/80">{watch.specs}</p>}
        </header>

        <div className="flex flex-wrap items-end justify-between gap-6 border-y hairline py-5">
          <div>
            <div className="eyebrow">Estimated value</div>
            <div className="mt-1 font-serif text-3xl text-ink">{formatMoney(current?.value)}</div>
            <div className="mt-1 text-xs text-ink-soft">
              {!current
                ? "Valuation in preparation"
                : current.source === "andy"
                  ? `Andy's valuation · ${formatDate(current.date)}`
                  : `Bureau Twelve Intelligence · ${formatDate(current.date)}`}
            </div>
          </div>
          <Sparkline valuations={history} />
        </div>

        {(estimate || watch.cash_offers?.show_to_client) && (
          <div className="grid gap-6 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <IntelligenceBlock estimate={estimate} />
            <CashOfferBlock offer={watch.cash_offers} />
          </div>
        )}

        <div className="grid gap-8 sm:grid-cols-2">
          <section>
            <h3 className="eyebrow mb-3">Valuation history</h3>
            {history.length === 0 ? (
              <p className="text-sm text-ink-soft">None yet.</p>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {[...history].reverse().map((v) => (
                  <li key={v.id}>
                    <div className="flex justify-between gap-4">
                      <span className="text-ink-soft">{formatDate(v.valued_on)}</span>
                      <span className="tabular-nums">{formatMoney(v.estimated_value)}</span>
                    </div>
                    {v.note && <p className="mt-0.5 font-serif text-[0.95rem] italic text-ink-soft">{v.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h3 className="eyebrow mb-3">Documents</h3>
            {documents.length === 0 ? (
              <p className="text-sm text-ink-soft">Box, papers and receipts will appear here.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {documents.map((d) => {
                  const href = urls.get(d.storage_path);
                  return (
                    <li key={d.id}>
                      {href ? (
                        <a href={href} target="_blank" rel="noreferrer" className="border-b border-brass-400/50 text-forest-800 hover:border-brass-500">
                          {d.label}
                        </a>
                      ) : (
                        <span>{d.label}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {photos.length > 1 && (
              <div className="mt-5 flex gap-2">
                {photos.slice(1, 5).map((p) => {
                  const src = urls.get(p.storage_path);
                  return src ? (
                    <a key={p.id} href={src} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={p.label} className="h-14 w-14 border hairline object-cover" />
                    </a>
                  ) : null;
                })}
              </div>
            )}
          </section>
        </div>

        {signalEditable && (
          <div className="mt-auto pt-2">
            <SignalSelector watchId={watch.id} value={watch.signals?.status ?? "keep"} />
          </div>
        )}
        {clientId && <OwnWatchTools watch={watch} clientId={clientId} />}
      </div>
    </article>
  );
}

import { SignalSelector } from "@/components/SignalSelector";
import { OwnWatchTools } from "@/components/OwnWatchTools";
import { WatchGallery } from "@/components/WatchGallery";
import { CashOfferPanel, MarketEstimateBlock } from "@/components/Intelligence";
import { latestEstimate, photoCrop } from "@/lib/collection";
import type { WatchWithDetails } from "@/lib/types";

export function WatchCard({
  watch,
  urls,
  signalEditable = true,
  clientId,
  offerRequested = false,
}: {
  watch: WatchWithDetails;
  urls: Map<string, string>;
  signalEditable?: boolean;
  /** When set, the viewing client gets their own add-photo / edit tools. */
  clientId?: string;
  /** An open cash-offer request from this client already exists for this watch. */
  offerRequested?: boolean;
}) {
  const estimate = latestEstimate(watch.market_estimates);
  const photos = watch.watch_files.filter((f) => f.kind === "photo");
  const documents = watch.watch_files.filter((f) => f.kind === "document");
  const gallery = photos.flatMap((p) => {
    const src = urls.get(p.storage_path);
    return src ? [{ id: p.id, src, label: p.label, ...photoCrop(p) }] : [];
  });
  const title = `${watch.brand} ${watch.model}`;

  return (
    <article id={`watch-${watch.id}`} className="scroll-mt-24 grid border hairline bg-cream-50 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <WatchGallery photos={gallery} title={title} />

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

        <div className="grid gap-8 border-t hairline pt-6 lg:grid-cols-2">
          <MarketEstimateBlock estimate={estimate} andyNote={watch.watch_notes?.note} history={watch.market_estimates} />
          <CashOfferPanel watchId={watch.id} offer={watch.cash_offers} timeToSell={estimate?.time_to_sell} requested={offerRequested} />
        </div>

        <div>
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

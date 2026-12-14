import { OwnWatchForm } from "@/components/OwnWatchForm";
import { WatchCard } from "@/components/WatchCard";
import { requireClient } from "@/lib/auth";
import { collectionTotal, signFileUrls, WATCH_SELECT } from "@/lib/collection";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { WatchWithDetails } from "@/lib/types";

// Reference look-ups run as server actions from this page.
export const maxDuration = 120;

export default async function MyCollectionPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const { data } = await supabase
    .from("watches")
    .select(WATCH_SELECT)
    .eq("client_id", profile.id)
    .order("created_at", { ascending: true });
  const watches = (data ?? []) as WatchWithDetails[];
  const urls = await signFileUrls(supabase, watches.flatMap((w) => w.watch_files.map((f) => f.storage_path)));
  const { total, asOf, includesAi } = collectionTotal(watches);
  const firstName = profile.full_name.split(" ")[0];

  return (
    <div>
      <section className="mb-16 grid items-end gap-8 md:grid-cols-2">
        <div>
          <div className="eyebrow">My Collection</div>
          <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">
            {firstName ? `Good to see you, ${firstName}.` : "Your collection"}
          </h1>
        </div>
        <div className="md:text-right">
          <div className="eyebrow">Total estimated collection value</div>
          <div className="mt-2 font-serif text-[2.6rem] text-ink tabular-nums">{formatMoney(total)}</div>
          <div className="mt-2 text-xs text-ink-soft">
            {watches.length} {watches.length === 1 ? "timepiece" : "timepieces"}
            {asOf && <> · latest estimate {formatDate(asOf)}</>}
            {includesAi && <> · includes Bureau Twelve Intelligence estimates</>}
          </div>
        </div>
      </section>

      {watches.length === 0 ? (
        <p className="border hairline bg-cream-50 p-12 text-center font-serif text-xl italic text-ink-soft">
          Your collection will appear here. Andy will add the pieces you bought through Bureau Twelve, and you can add any others below.
        </p>
      ) : (
        <div className="space-y-12">
          {watches.map((w) => (
            <WatchCard key={w.id} watch={w} urls={urls} clientId={profile.id} />
          ))}
        </div>
      )}
      <div className="mt-12">
        <OwnWatchForm startOpen={watches.length === 0} />
      </div>
      <p className="mt-12 text-center text-xs text-ink-soft">
        Estimates are Bureau Twelve&rsquo;s private guidance, not offers. Ask Andy for a formal valuation.
      </p>
    </div>
  );
}

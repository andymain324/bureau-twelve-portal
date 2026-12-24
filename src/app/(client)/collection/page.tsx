import { AskAndySetUp } from "@/components/AskAndySetUp";
import { OwnWatchForm } from "@/components/OwnWatchForm";
import { ViewToggle } from "@/components/ViewToggle";
import { WatchCard } from "@/components/WatchCard";
import { WatchTile } from "@/components/WatchTile";
import { cookies } from "next/headers";
import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { estimatedTotal, signFileUrls, totalBasis, WATCH_SELECT } from "@/lib/collection";
import { formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { WatchWithDetails } from "@/lib/types";

// Reference look-ups run as server actions from this page.
export const maxDuration = 120;

export default async function MyCollectionPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const profile = await requireClient();
  const params = await searchParams;
  const asked = params.view;
  const saved = (await cookies()).get("collection_view")?.value;
  const view: "list" | "grid" = (asked ?? saved) === "grid" ? "grid" : "list";
  const supabase = await createClient();
  const { data } = await supabase
    .from("watches")
    .select(WATCH_SELECT)
    .eq("client_id", profile.id)
    .order("created_at", { ascending: true });
  const watches = (data ?? []) as WatchWithDetails[];
  const urls = await signFileUrls(supabase, watches.flatMap((w) => w.watch_files.map((f) => f.storage_path)));
  const value = estimatedTotal(watches);
  // Open cash-offer requests, so a request already sent shows as sent (only if newer than any posted offer).
  const { data: reqs } = await supabase
    .from("contact_requests")
    .select("watch_id, created_at")
    .eq("client_id", profile.id)
    .eq("type", "cash_offer")
    .neq("status", "closed");
  const requested = new Set(
    (reqs ?? [])
      .filter((r) => {
        const w = watches.find((x) => x.id === r.watch_id);
        return w && (!w.cash_offers || r.created_at > w.cash_offers.updated_at);
      })
      .map((r) => r.watch_id as string),
  );

  return (
    <div>
      <section className="mb-16 grid items-end gap-8 md:grid-cols-2">
        <div>
          <div className="eyebrow">My Collection</div>
          <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">
            Your collection
          </h1>
        </div>
        {watches.length > 0 && (
          <div className="md:text-right">
            <div className="eyebrow">{value.counted > 0 && value.counted < value.of ? "Collection value so far" : "Estimated collection value"}</div>
            {value.counted > 0 ? (
              <div className="mt-2 font-serif text-[2.6rem] text-ink tabular-nums">{formatMoney(value.total)}</div>
            ) : (
              <div className="mt-2 font-serif text-2xl italic text-ink-soft">Estimates to come</div>
            )}
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-ink-soft md:ml-auto">{totalBasis(value)}</p>
          </div>
        )}
      </section>

      {watches.length === 0 ? (
        <div className="-mt-6 max-w-xl">
          <p className="font-serif text-xl italic text-ink-soft">Begin with whichever watch is on your wrist today.</p>
          <div className="mt-3">
            <AskAndySetUp />
          </div>
        </div>
      ) : (
        <>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Link href="/collection/record" className="text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink">
              Your record
            </Link>
            <a
              href="/collection/schedule"
              download
              title="A private PDF of every piece, with photographs, documents on file and market estimates"
              className="group text-xs text-ink-soft"
            >
              <span className="text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 group-hover:text-ink">Download collection schedule</span>
              <span className="ml-2">PDF, for your insurer or your records</span>
            </a>
            </div>
            <ViewToggle view={view} />
          </div>
          {view === "grid" ? (
            <ul className="grid grid-cols-2 gap-4 sm:gap-8 lg:grid-cols-3">
              {watches.map((w) => (
                <li key={w.id}>
                  <WatchTile watch={w} urls={urls} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="space-y-12">
              {watches.map((w) => (
                <WatchCard key={w.id} watch={w} urls={urls} clientId={profile.id} offerRequested={requested.has(w.id)} />
              ))}
            </div>
          )}
        </>
      )}
      <div id="add" className="mt-12 scroll-mt-24">
        <OwnWatchForm clientId={profile.id} startOpen={watches.length === 0 || params.add === "1"} />
      </div>
      <p className="mt-12 text-center text-xs text-ink-soft">
        Market estimates are indicative only. Our cash offers are firm until their expiry date.
      </p>
    </div>
  );
}

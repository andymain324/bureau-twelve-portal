import Link from "next/link";
import { Suspense } from "react";
import { AskAndySetUp } from "@/components/AskAndySetUp";
import { AvailableStrip } from "@/components/AvailableStrip";
import { GrailBand, GrailInvitation } from "@/components/GrailBand";
import { MilestoneCard } from "@/components/MilestoneCard";
import { MilestoneDial, ValueSeal } from "@/components/MilestoneDial";
import { Monogram } from "@/components/Monogram";
import { RecordStrip } from "@/components/RecordStrip";
import { WelcomeGuide } from "@/components/WelcomeGuide";
import { WatchFrame } from "@/components/WatchFrame";
import { requireClient } from "@/lib/auth";
import { estimatedTotal, formatRange, liveOffer, marketEstimate, photoCrop, signFileUrls, totalBasis, WATCH_SELECT } from "@/lib/collection";
import { formatMoney } from "@/lib/format";
import { currentGrail } from "@/lib/grail";
import { announcement } from "@/lib/milestones";
import { createClient } from "@/lib/supabase/server";
import {
  CONTACT_STATUS_LABEL,
  CONTACT_TYPE_LABEL,
  TIER_LABEL,
  twelveNumber,
  type ContactRequest,
  type Grail,
  type Milestone,
  type Recommendation,
  type WatchWithDetails,
  type WishlistItem,
} from "@/lib/types";

function SectionHead({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-4 border-b hairline pb-3">
      <h2 className="eyebrow">{title}</h2>
      <Link href={href} className="text-[0.72rem] tracking-[0.2em] uppercase text-brass-600 hover:text-ink">
        {link}
      </Link>
    </div>
  );
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const profile = await requireClient();
  const supabase = await createClient();
  const [watchRes, recRes, wishRes, reqRes, stoneRes, grailRes] = await Promise.all([
    supabase.from("watches").select(WATCH_SELECT).eq("client_id", profile.id).order("created_at", { ascending: true }),
    supabase.from("recommendations").select("*").eq("client_id", profile.id).order("created_at", { ascending: false }),
    supabase.from("wishlist_items").select("*").eq("client_id", profile.id).order("priority").order("created_at").limit(3),
    supabase.from("contact_requests").select("*").eq("client_id", profile.id).order("created_at", { ascending: false }).limit(3),
    supabase.from("milestones").select("*").eq("client_id", profile.id),
    supabase.from("grails").select("*").eq("client_id", profile.id),
  ]);
  const watches = (watchRes.data ?? []) as WatchWithDetails[];
  const recs = (recRes.data ?? []) as Recommendation[];
  const wishes = (wishRes.data ?? []) as WishlistItem[];
  const requests = (reqRes.data ?? []) as ContactRequest[];
  const milestones = (stoneRes.data ?? []) as Milestone[];
  const grail = currentGrail((grailRes.data ?? []) as Grail[]);

  const covers = watches.slice(0, 4).map((w) => {
    const f = w.watch_files.find((f) => f.kind === "photo");
    return { w, path: f?.storage_path, crop: photoCrop(f) };
  });
  const [urls, wishUrls] = await Promise.all([
    signFileUrls(supabase, covers.flatMap((c) => (c.path ? [c.path] : []))),
    signFileUrls(supabase, wishes.flatMap((w) => (w.photo_path ? [w.photo_path] : [])), "wishlist-photos"),
  ]);
  const value = estimatedTotal(watches);
  const offers = watches.filter((w) => liveOffer(w.cash_offers));
  const awaiting = recs.filter((r) => !r.response);
  const latestRec = awaiting[0] ?? recs[0];
  const openRequests = requests.filter((r) => r.status !== "closed").length;
  const firstName = profile.full_name.split(" ")[0];
  const showGuide = !profile.welcomed_at || (await searchParams).tour === "1";
  // One card for whatever is new in the record, once the first-visit guide is behind them.
  const news = showGuide ? null : announcement(milestones, (id) => watches.find((w) => w.id === id)?.model ?? null);
  const newHere = !profile.welcomed_at || watches.length === 0;
  const greeting = newHere ? "Welcome" : "Welcome back";

  return (
    <div className="space-y-10 sm:space-y-16">
      {showGuide && <WelcomeGuide firstName={firstName} hasWatches={watches.length > 0} />}
      {/* Welcome + client details */}
      <section className="grid items-end gap-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <div className="eyebrow">Your private office</div>
          <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">{firstName ? `${greeting}, ${firstName}.` : `${greeting}.`}</h1>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-5 border-t hairline pt-5 text-sm md:border-t-0 md:border-l md:pl-8 md:pt-0">
          <div>
            <dt className="eyebrow">Client tier</dt>
            <dd className="mt-1.5 whitespace-nowrap font-serif text-lg text-ink">{TIER_LABEL[profile.tier]}</dd>
          </div>
          {profile.tier === "the_twelve" && profile.member_number != null && (
            <div>
              <dt className="eyebrow">Number</dt>
              <dd className="mt-1.5 whitespace-nowrap font-serif text-lg text-ink">{twelveNumber(profile.member_number)}</dd>
            </div>
          )}
          {profile.member_since && (
            <div>
              <dt className="eyebrow">Since</dt>
              <dd className="mt-1.5 whitespace-nowrap font-serif text-lg text-ink">{new Date(profile.member_since).getUTCFullYear()}</dd>
            </div>
          )}
        </dl>
      </section>

      {news && (
        <MilestoneCard key={news.ids.join()} ids={news.ids} title={news.title} text={news.text}>
          {news.pieces ? <MilestoneDial pieces={news.pieces} className="w-full" /> : <ValueSeal figure={news.figure} className="w-full" />}
        </MilestoneCard>
      )}

      {/* Collection value + snapshot, or how to begin */}
      {watches.length === 0 ? (
        <section className="grid gap-10 bg-forest-950 px-7 py-12 text-cream-50 sm:px-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-center lg:px-14 lg:py-16">
          <div>
            <div className="eyebrow !text-brass-300">My Collection</div>
            <h2 className="mt-3 text-[2rem] leading-tight">Let&rsquo;s begin your collection.</h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-cream-50/80">
              Add a watch with a photo and its reference. We&rsquo;ll prepare a market estimate and keep its papers beside it.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
              <Link href="/collection?add=1" className="bg-brass-300 px-8 py-4 text-[0.75rem] tracking-[0.18em] uppercase text-forest-950 transition hover:bg-cream-50">
                Add my first watch
              </Link>
              <AskAndySetUp dark />
            </div>
          </div>
          <Monogram size={220} className="mx-auto hidden opacity-70 md:block" />
        </section>
      ) : (
        <section>
          <div className="grid gap-8 bg-forest-950 px-8 py-10 text-cream-50 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-center lg:px-12">
            <div>
              <div className="text-[0.72rem] tracking-[0.18em] uppercase text-brass-300">{value.counted > 0 && value.counted < value.of ? "Collection value so far" : "Estimated collection value"}</div>
              {value.counted > 0 ? (
                <div className="mt-3 font-serif text-[3.2rem] leading-none tabular-nums lg:text-[3.6rem]">{formatMoney(value.total)}</div>
              ) : (
                <div className="mt-3 font-serif text-3xl italic text-cream-50/90">Estimates to come</div>
              )}
              <p className="mt-4 max-w-xs text-[0.8rem] leading-relaxed text-cream-50/80">{totalBasis(value)}</p>
              <Link
                href="/collection"
                className="mt-6 inline-block border border-brass-400/60 px-5 py-2.5 text-[0.72rem] tracking-[0.18em] uppercase text-brass-300 hover:border-brass-300 hover:text-cream-50"
              >
                View collection
              </Link>
            </div>
            {covers.length > 0 ? (
              <ul className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-4 sm:gap-x-5">
                {covers.map(({ w, path, crop }) => {
                  const src = path ? urls.get(path) : undefined;
                  const m = marketEstimate(w);
                  return (
                    <li key={w.id}>
                      <Link href="/collection" className="group block">
                        <WatchFrame src={src} alt={`${w.brand} ${w.model}`} focus={crop.focus} zoom={crop.zoom} matte="p-[6%]" className="transition group-hover:brightness-[1.03]" />
                        <div className="mt-3 text-[0.7rem] tracking-[0.2em] uppercase text-brass-300">{w.brand}</div>
                        <div className="font-serif text-sm leading-snug">{w.model}</div>
                        <div className="mt-0.5 text-[0.75rem] tabular-nums text-cream-50/75">
                          {m ? formatRange(m.low, m.high, true) : <span className="italic">Estimate to come</span>}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="font-serif text-lg italic text-cream-50/70">Your pieces will appear here once they are recorded.</p>
            )}
          </div>
          {offers.length > 0 && (
            <Link href="/collection" className="block border-x border-b hairline bg-cream-50 px-8 py-4 text-sm text-ink hover:bg-cream-100 lg:px-12">
              <span className="eyebrow mr-3">Our offer</span>
              {offers.length === 1
                ? `A cash offer of ${formatMoney(offers[0].cash_offers?.amount)} on your ${offers[0].brand} ${offers[0].model}.`
                : `Cash offers on ${offers.length} of your pieces.`}
            </Link>
          )}
        </section>
      )}

      {watches.length > 0 && <RecordStrip watches={watches} milestones={milestones} />}

      {grail ? <GrailBand grail={grail} /> : !grailRes.error && <GrailInvitation />}

      {/* Selected / Wishlist / Concierge */}
      <section className="grid gap-12 md:grid-cols-3">
        <div>
          <SectionHead title="Selected for you" href="/selected" link="View all" />
          {latestRec ? (
            <>
              {awaiting.length > 0 && (
                <p className="mb-3 text-xs text-brass-600">
                  {awaiting.length} awaiting your response
                </p>
              )}
              <p className="font-serif text-lg leading-snug text-ink">{latestRec.description}</p>
              {latestRec.price != null && <p className="mt-1 text-sm tabular-nums text-ink-soft">{formatMoney(latestRec.price)}</p>}
              <p className="mt-3 font-serif italic leading-relaxed text-ink-soft">&ldquo;{latestRec.why_note}&rdquo;</p>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Our recommendations for you will appear here.</p>
          )}
        </div>

        <div>
          <SectionHead title="Your wishlist" href="/wishlist" link="Manage" />
          {wishes.length > 0 ? (
            <ul className="space-y-3">
              {wishes.map((w) => (
                <li key={w.id} className="flex items-center gap-4">
                  <WatchFrame src={w.photo_path ? wishUrls.get(w.photo_path) : undefined} alt={`${w.brand} ${w.model}`} ratio="aspect-square" matte="p-1" className="w-14 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[0.7rem] tracking-[0.2em] uppercase text-brass-600">{w.brand}</div>
                    <div className="font-serif text-ink">{w.model}</div>
                    {w.reference && <div className="text-xs text-ink-soft">Ref. {w.reference}</div>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Which watch have you always wanted? Add it, and we&rsquo;ll look out for it.</p>
          )}
        </div>

        <div>
          <SectionHead title="With your concierge" href="/contact" link="Contact" />
          {requests.length > 0 ? (
            <>
              {openRequests > 0 && <p className="mb-3 text-xs text-brass-600">{openRequests} open</p>}
              <ul className="space-y-3">
                {requests.map((r) => (
                  <li key={r.id} className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="text-ink">{CONTACT_TYPE_LABEL[r.type]}</span>
                    <span className="shrink-0 text-xs text-ink-soft">{CONTACT_STATUS_LABEL[r.status]}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Questions, cash offers and trades. Every note gets a personal reply.</p>
          )}
        </div>
      </section>

      <Suspense fallback={null}>
        <AvailableStrip />
      </Suspense>
    </div>
  );
}

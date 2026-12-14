import Link from "next/link";
import { WatchPlaceholder } from "@/components/WatchPlaceholder";
import { requireClient } from "@/lib/auth";
import { collectionTotal, currentValue, signFileUrls, WATCH_SELECT } from "@/lib/collection";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import {
  CONTACT_STATUS_LABEL,
  CONTACT_TYPE_LABEL,
  TIER_LABEL,
  type ContactRequest,
  type Recommendation,
  type WatchWithDetails,
  type WishlistItem,
} from "@/lib/types";

function SectionHead({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-4 border-b hairline pb-3">
      <h2 className="eyebrow">{title}</h2>
      <Link href={href} className="text-[0.65rem] tracking-[0.2em] uppercase text-brass-600 hover:text-ink">
        {link}
      </Link>
    </div>
  );
}

export default async function HomePage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const [watchRes, recRes, wishRes, reqRes] = await Promise.all([
    supabase.from("watches").select(WATCH_SELECT).eq("client_id", profile.id).order("created_at", { ascending: true }),
    supabase.from("recommendations").select("*").eq("client_id", profile.id).order("created_at", { ascending: false }),
    supabase.from("wishlist_items").select("*").eq("client_id", profile.id).order("priority").order("created_at").limit(3),
    supabase.from("contact_requests").select("*").eq("client_id", profile.id).order("created_at", { ascending: false }).limit(3),
  ]);
  const watches = (watchRes.data ?? []) as WatchWithDetails[];
  const recs = (recRes.data ?? []) as Recommendation[];
  const wishes = (wishRes.data ?? []) as WishlistItem[];
  const requests = (reqRes.data ?? []) as ContactRequest[];

  const covers = watches.slice(0, 4).map((w) => ({ w, path: w.watch_files.find((f) => f.kind === "photo")?.storage_path }));
  const [urls, wishUrls] = await Promise.all([
    signFileUrls(supabase, covers.flatMap((c) => (c.path ? [c.path] : []))),
    signFileUrls(supabase, wishes.flatMap((w) => (w.photo_path ? [w.photo_path] : [])), "wishlist-photos"),
  ]);
  const { total, asOf, includesAi } = collectionTotal(watches);
  const offers = watches.filter((w) => w.cash_offers?.show_to_client);
  const awaiting = recs.filter((r) => !r.response);
  const latestRec = awaiting[0] ?? recs[0];
  const openRequests = requests.filter((r) => r.status !== "closed").length;
  const firstName = profile.full_name.split(" ")[0];

  return (
    <div className="space-y-16">
      {/* Welcome + client details */}
      <section className="grid items-end gap-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <div className="eyebrow">Your private office</div>
          <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">{firstName ? `Welcome back, ${firstName}.` : "Welcome back."}</h1>
        </div>
        <dl className="grid grid-cols-3 gap-6 border-t hairline pt-5 text-sm md:border-t-0 md:border-l md:pl-8 md:pt-0">
          <div>
            <dt className="eyebrow">Tier</dt>
            <dd className="mt-1.5 font-serif text-lg text-ink">{TIER_LABEL[profile.tier]}</dd>
          </div>
          <div>
            <dt className="eyebrow">Client no.</dt>
            <dd className="mt-1.5 font-serif text-lg text-ink">
              {profile.member_number != null ? String(profile.member_number).padStart(3, "0") : "—"}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Since</dt>
            <dd className="mt-1.5 font-serif text-lg text-ink">{profile.member_since ? new Date(profile.member_since).getUTCFullYear() : "—"}</dd>
          </div>
        </dl>
      </section>

      {/* Collection value + snapshot */}
      <section>
        <div className="grid gap-8 bg-forest-950 px-8 py-10 text-cream-50 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-center lg:px-12">
          <div>
            <div className="text-[0.68rem] tracking-[0.22em] uppercase text-brass-300">Collection value</div>
            <div className="mt-2 font-serif text-[2.6rem] tabular-nums">{formatMoney(total)}</div>
            <div className="mt-2 text-xs text-cream-50/60">
              {watches.length} {watches.length === 1 ? "timepiece" : "timepieces"}
              {asOf && <> · as of {formatDate(asOf)}</>}
              {includesAi && <> · includes AI-assisted estimates</>}
            </div>
            <Link
              href="/collection"
              className="mt-6 inline-block border border-brass-400/60 px-5 py-2.5 text-[0.65rem] tracking-[0.22em] uppercase text-brass-300 hover:border-brass-300 hover:text-cream-50"
            >
              View collection
            </Link>
          </div>
          {covers.length > 0 ? (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {covers.map(({ w, path }) => {
                const src = path ? urls.get(path) : undefined;
                const v = currentValue(w);
                return (
                  <li key={w.id}>
                    <Link href="/collection" className="group block">
                      <div className="flex aspect-square items-center justify-center overflow-hidden bg-white ring-1 ring-brass-400/25">
                        {src ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={src} alt={`${w.brand} ${w.model}`} className="max-h-[85%] max-w-[85%] object-contain transition group-hover:scale-105" />
                        ) : (
                          <WatchPlaceholder label={`${w.brand} ${w.model}`} />
                        )}
                      </div>
                      <div className="mt-2 text-[0.6rem] tracking-[0.2em] uppercase text-brass-300">{w.brand}</div>
                      <div className="truncate font-serif text-sm">{w.model}</div>
                      <div className="text-xs tabular-nums text-cream-50/60">{formatMoney(v?.value)}</div>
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
            <span className="eyebrow mr-3">From Andy</span>
            {offers.length === 1
              ? `A cash offer of ${formatMoney(offers[0].cash_offers?.amount)} on your ${offers[0].brand} ${offers[0].model}.`
              : `Cash offers on ${offers.length} of your pieces.`}
          </Link>
        )}
      </section>

      {/* Selected / Wishlist / With Andy */}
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
              <p className="mt-3 line-clamp-3 font-serif italic text-ink-soft">&ldquo;{latestRec.why_note}&rdquo;</p>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Andy&rsquo;s recommendations for you will appear here.</p>
          )}
        </div>

        <div>
          <SectionHead title="Your wishlist" href="/wishlist" link="Manage" />
          {wishes.length > 0 ? (
            <ul className="space-y-3">
              {wishes.map((w) => (
                <li key={w.id} className="flex items-center gap-4">
                  <div className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border hairline ${w.photo_path && wishUrls.get(w.photo_path) ? "bg-white" : "bg-forest-900"}`}>
                    {w.photo_path && wishUrls.get(w.photo_path) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={wishUrls.get(w.photo_path)} alt="" className="max-h-[88%] max-w-[88%] object-contain" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/brand/dial.png" alt="" className="w-1/2 opacity-60" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[0.6rem] tracking-[0.2em] uppercase text-brass-600">{w.brand}</div>
                    <div className="font-serif text-ink">{w.model}</div>
                    {w.reference && <div className="text-xs text-ink-soft">Ref. {w.reference}</div>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Tell Andy what you are hunting for.</p>
          )}
        </div>

        <div>
          <SectionHead title="With Andy" href="/contact" link="Contact" />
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
            <p className="text-sm text-ink-soft">Questions, cash offers and trades. Andy replies personally.</p>
          )}
        </div>
      </section>
    </div>
  );
}

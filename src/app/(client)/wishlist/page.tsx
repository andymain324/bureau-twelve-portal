import Link from "next/link";
import { MakeGrailButton } from "@/components/GrailForm";
import { RemoveWishButton } from "@/components/RemoveWishButton";
import { WishForm } from "@/components/WishForm";
import { WishPhoto } from "@/components/WishPhoto";
import { signFileUrls } from "@/lib/collection";
import { requireClient } from "@/lib/auth";
import { formatDate, formatMoney } from "@/lib/format";
import { currentGrail } from "@/lib/grail";
import { createClient } from "@/lib/supabase/server";
import { PRIORITY_LABEL, type Grail, type WishlistItem } from "@/lib/types";

export default async function WishlistPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const [{ data }, grailRes] = await Promise.all([
    supabase
      .from("wishlist_items")
      .select("*")
      .eq("client_id", profile.id)
      .order("priority", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase.from("grails").select("*").eq("client_id", profile.id),
  ]);
  const grail = currentGrail((grailRes.data ?? []) as Grail[]);
  const canChoose = !grailRes.error && grail?.status !== "trail";
  const items = (data ?? []) as WishlistItem[];
  const photos = await signFileUrls(supabase, items.flatMap((w) => (w.photo_path ? [w.photo_path] : [])), "wishlist-photos");

  return (
    <div>
      <section className="mb-14">
        <div className="eyebrow">My Wishlist</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">The pieces you&rsquo;re waiting for.</h1>
        {!grailRes.error && (
          <Link href="/wishlist/grail" className="mt-6 flex items-end justify-between gap-x-8 border-y sm:items-baseline hairline py-4 hover:bg-cream-50">
            <span>
              <span className="eyebrow mr-4 block sm:inline">Your Grail</span>
              <span className="font-serif text-lg text-ink">{grail ? `${grail.brand} ${grail.model}` : "Which watch would you wait for?"}</span>
            </span>
            <span className="shrink-0 text-[0.72rem] tracking-[0.18em] uppercase text-brass-600">{grail ? "View" : "Name it"}</span>
          </Link>
        )}
      </section>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section>
          {items.length === 0 ? (
            <p className="border hairline bg-cream-50 p-12 text-center font-serif text-xl italic text-ink-soft">
              Nothing here yet. Add the first piece you&rsquo;re hoping to find.
            </p>
          ) : (
            <ul className="divide-y border-y hairline divide-brass-500/25">
              {items.map((w) => (
                <li key={w.id} className="flex gap-6 py-7">
                  <WishPhoto clientId={profile.id} itemId={w.id} src={w.photo_path ? photos.get(w.photo_path) : undefined} label={`${w.brand} ${w.model}`} />
                  <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="eyebrow">{w.brand}</div>
                      <h2 className="mt-1 text-2xl text-ink">{w.model}</h2>
                      {w.reference && <p className="mt-0.5 text-sm text-ink-soft">Ref. {w.reference}</p>}
                    </div>
                    {w.target_budget != null && (
                      <div className="ml-auto text-right">
                        <div className="eyebrow">Target budget</div>
                        <div className="mt-1 font-serif text-xl tabular-nums text-ink">{formatMoney(w.target_budget)}</div>
                      </div>
                    )}
                  </div>
                  {w.notes && <p className="mt-3 max-w-prose font-serif text-lg italic text-ink-soft">{w.notes}</p>}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-ink-soft">
                    <span>
                      <span className={w.priority === 1 ? "text-brass-600" : ""}>{PRIORITY_LABEL[w.priority]} priority</span>
                      {" · "}Added {formatDate(w.created_at)}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-6 gap-y-1">
                      {grail?.wishlist_item_id === w.id ? (
                        <span className="py-1 text-[0.72rem] tracking-[0.18em] uppercase text-forest-800">Your Grail</span>
                      ) : (
                        canChoose && <MakeGrailButton wishId={w.id} />
                      )}
                      <RemoveWishButton id={w.id} />
                    </span>
                  </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <WishForm />
        </aside>
      </div>
    </div>
  );
}

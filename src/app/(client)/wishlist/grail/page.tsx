import Link from "next/link";
import { GrailBand } from "@/components/GrailBand";
import { GrailForm, MakeGrailButton } from "@/components/GrailForm";
import { requireClient } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { currentGrail } from "@/lib/grail";
import { createClient } from "@/lib/supabase/server";
import type { Grail, WishlistItem } from "@/lib/types";

export default async function GrailPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const [{ data: grailRows }, { data: wishRows }] = await Promise.all([
    supabase.from("grails").select("*").eq("client_id", profile.id).order("created_at"),
    supabase.from("wishlist_items").select("*").eq("client_id", profile.id).order("priority").order("created_at"),
  ]);
  const grails = (grailRows ?? []) as Grail[];
  const g = currentGrail(grails);
  const earlier = grails.filter((x) => x.status === "found" && x.id !== g?.id);
  const wishes = ((wishRows ?? []) as WishlistItem[]).filter((w) => w.id !== g?.wishlist_item_id);
  const canName = !g || g.status !== "trail";

  return (
    <div>
      {g && (
        <div className="-mt-12 lg:-mt-16">
          <GrailBand grail={g} page />
        </div>
      )}
      {canName && (
        <section className={g ? "mt-16" : ""}>
          <Link href="/wishlist" className="eyebrow hover:!text-ink">
            My Wishlist
          </Link>
          {g ? (
            <h2 className="mt-2 text-[2rem] leading-tight text-ink">{g.status === "found" ? "What would you wait for next?" : "Changed your mind?"}</h2>
          ) : (
            <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">Which watch would you wait for?</h1>
          )}
          <p className="mt-3 max-w-xl font-serif text-lg italic text-ink-soft">
            {g?.status === "sought" ? "You can name another Grail until we are on the trail of this one." : "Name one, above all the others. We begin looking the day you do."}
          </p>
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <GrailForm key={g?.id ?? "new"} current={g?.status === "sought" ? g : undefined} />
            {wishes.length > 0 && (
              <div>
                <h3 className="border-b hairline pb-3 font-serif text-lg text-ink">Or choose from your wishlist</h3>
                <ul className="divide-y divide-brass-500/25">
                  {wishes.map((w) => (
                    <li key={w.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4">
                      <div className="min-w-0">
                        <div className="eyebrow">{w.brand}</div>
                        <div className="font-serif text-lg text-ink">{w.model}</div>
                      </div>
                      <MakeGrailButton wishId={w.id} label="Choose" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
      {earlier.length > 0 && (
        <section className="mt-16">
          <h2 className="eyebrow border-b hairline pb-3">Found before</h2>
          <ul className="divide-y divide-brass-500/25">
            {earlier.map((x) => (
              <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
                <span className="font-serif text-lg text-ink">
                  {x.brand} {x.model}
                </span>
                <span className="text-sm text-ink-soft">{formatDate(x.found_on)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

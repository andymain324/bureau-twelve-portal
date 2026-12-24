import Link from "next/link";
import { MilestoneDial } from "@/components/MilestoneDial";
import { collectionDistinctions } from "@/lib/distinctions";
import { highestValue, piecesInWords, stepMoney } from "@/lib/milestones";
import type { Milestone, Watch } from "@/lib/types";

const SHOWN = 5;

/** Home: the collection's record at a glance. */
export function RecordStrip({ watches, milestones }: { watches: Watch[]; milestones: Milestone[] }) {
  const held = collectionDistinctions(watches).filter((d) => d.watches.length > 0);
  const value = highestValue(milestones);
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4 border-b hairline pb-3">
        <h2 className="eyebrow">Your record</h2>
        <Link href="/collection/record" className="text-[0.72rem] tracking-[0.2em] uppercase text-brass-600 hover:text-ink">
          View all
        </Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-8 pt-7">
        <div className="flex items-center gap-5">
          <MilestoneDial pieces={watches.length} className="w-26 shrink-0" />
          <div>
            <p className="font-serif text-xl leading-snug text-ink">{piecesInWords(watches.length)}</p>
            {value != null && <p className="mt-1.5 text-sm text-ink-soft">Collection value past {stepMoney(value)}</p>}
          </div>
        </div>
        {held.length > 0 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-5 sm:gap-x-6">
            {held.slice(0, SHOWN).map((d) => (
              <li key={d.key} className="w-20 text-center text-[0.8rem] leading-snug text-brass-700 sm:w-22">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/marks/${d.key}.svg`} alt="" width={200} height={200} className="mb-2.5 h-auto w-full" />
                {d.name}
              </li>
            ))}
            {held.length > SHOWN && (
              <li className="flex w-20 items-center justify-center pb-6 text-center font-serif text-sm italic text-ink-soft">and {held.length - SHOWN} more</li>
            )}
          </ul>
        )}
      </div>
    </section>
  );
}

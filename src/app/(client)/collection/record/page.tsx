import Link from "next/link";
import { FULL_BLEED } from "@/components/GrailBand";
import { MilestoneDial } from "@/components/MilestoneDial";
import { requireClient } from "@/lib/auth";
import { estimatedTotal, WATCH_SELECT } from "@/lib/collection";
import { collectionDistinctions } from "@/lib/distinctions";
import { formatMoney, formatMonth } from "@/lib/format";
import { PIECE_STEPS, stepMoney, VALUE_STEPS } from "@/lib/milestones";
import { createClient } from "@/lib/supabase/server";
import type { Milestone, WatchWithDetails } from "@/lib/types";

const COUNT = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "All"];

export default async function RecordPage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const [{ data: watchRows }, { data: stoneRows }] = await Promise.all([
    supabase.from("watches").select(WATCH_SELECT).eq("client_id", profile.id).order("created_at"),
    supabase.from("milestones").select("*").eq("client_id", profile.id),
  ]);
  const watches = (watchRows ?? []) as WatchWithDetails[];
  const reached = new Map(((stoneRows ?? []) as Milestone[]).map((m) => [`${m.kind}:${Number(m.threshold)}`, m]));
  const model = new Map(watches.map((w) => [w.id, w.model]));
  const value = estimatedTotal(watches);
  const marks = collectionDistinctions(watches);
  const held = marks.filter((d) => d.watches.length > 0).length;

  return (
    <div>
      <section>
        <Link href="/collection" className="eyebrow hover:!text-ink">
          My Collection
        </Link>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">Your record</h1>
        <p className="mt-3 font-serif text-lg italic text-ink-soft">What your collection has become, one watch at a time.</p>
      </section>

      <section className="mt-14">
        <h2 className="eyebrow border-b hairline pb-3">Pieces</h2>
        <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
          {PIECE_STEPS.map((s) => {
            const m = reached.get(`pieces:${s.at}`);
            const by = m?.watch_id ? model.get(m.watch_id) : null;
            return (
              <li key={s.at}>
                <MilestoneDial pieces={s.at} muted={!m} className="w-32" />
                <h3 className={`mt-4 text-lg ${m ? "text-ink" : "text-ink-soft"}`}>{s.name}</h3>
                <p className="mt-1 text-[0.82rem] leading-relaxed text-ink-soft">{m ? [by, formatMonth(m.reached_at)].filter(Boolean).join(", ") : s.count}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`${FULL_BLEED} mt-16 bg-forest-950 text-cream-50`}>
        <div className="mx-auto max-w-6xl px-6 py-14 lg:px-10">
          <h2 className="eyebrow !text-brass-300">Estimated collection value</h2>
          {value.counted > 0 ? (
            <p className="mt-2 font-serif text-[2.6rem] leading-tight tabular-nums">{formatMoney(value.total)}</p>
          ) : (
            <p className="mt-2 font-serif text-2xl italic text-cream-50/80">Estimates to come</p>
          )}
          {/* An engraved scale: across on a wide screen, down on a phone. */}
          <ol className="mt-8 grid border-l border-brass-400/40 lg:grid-cols-8 lg:border-l-0">
            {VALUE_STEPS.map((at, i) => {
              const m = reached.get(`value:${at}`);
              const onward = reached.has(`value:${VALUE_STEPS[i + 1]}`);
              return (
                <li key={at} className="relative py-3.5 pl-12 lg:p-0">
                  <span aria-hidden className={`absolute left-0 top-1/2 -translate-y-1/2 lg:hidden ${m ? "h-[3px] w-8 bg-brass-300" : "h-px w-5 bg-brass-400/60"}`} />
                  <div aria-hidden className={`relative hidden h-11 border-b lg:block ${onward ? "border-brass-300" : "border-brass-400/40"}`}>
                    <span className={`absolute bottom-0 left-0 ${m ? "h-10 w-[3px] bg-brass-300" : "h-7 w-px bg-brass-400/60"}`} />
                    {i < VALUE_STEPS.length - 1 &&
                      Array.from({ length: 9 }, (_, j) => (
                        <span key={j} className={`absolute bottom-0 w-px ${j === 4 ? "h-3.5" : "h-2"} ${onward ? "bg-brass-300" : "bg-brass-400/40"}`} style={{ left: `${(j + 1) * 10}%` }} />
                      ))}
                  </div>
                  <p className={`whitespace-nowrap font-serif text-[1.05rem] lg:mt-4 ${m ? "text-cream-50" : "text-cream-50/70"}`}>{stepMoney(at)}</p>
                  {m && <p className="mt-0.5 text-[0.8rem] leading-snug text-brass-300">Reached {formatMonth(m.reached_at)}</p>}
                </li>
              );
            })}
          </ol>
          <p className="mt-9 text-sm text-cream-50/80">Once reached, a milestone stays on your record, whatever the market does next.</p>
        </div>
      </section>

      <section className="mt-16">
        <div className="flex items-baseline justify-between gap-4 border-b hairline pb-3">
          <h2 className="eyebrow">Distinctions</h2>
          <span className="eyebrow">{COUNT[held]} of twelve</span>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 sm:grid-cols-3 lg:grid-cols-6">
          {marks.map((d) => {
            const has = d.watches.length > 0;
            return (
              <li key={d.key} className="text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/marks/${d.key}${has ? "" : "-open"}.svg`} alt={has ? "In your collection" : "Not yet in your collection"} width={200} height={200} className="mx-auto h-auto w-32" />
                <h3 className={`mt-4 text-base ${has ? "text-ink" : "text-ink-soft"}`}>{d.name}</h3>
                <p className="mx-auto mt-1 max-w-44 text-balance text-[0.82rem] leading-normal text-ink-soft">
                  {!has ? d.line : d.watches.length > 2 ? `${d.watches[0].model} and ${d.watches.length - 1} others` : d.watches.map((w) => w.model).join(" and ")}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

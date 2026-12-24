import Link from "next/link";
import { ValueForm } from "@/components/admin/ValueForm";
import { formatRange, marketEstimate } from "@/lib/collection";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { MarketEstimate, Watch } from "@/lib/types";

type Row = Watch & { created_at: string; market_estimates: MarketEstimate[] };

/** A value Andy set stays until he changes it, so point out the ones worth another look. */
const REVIEW_DAYS = 90;
const daysOld = (iso: string) => (Date.now() - new Date(iso).getTime()) / 86_400_000;

export default async function ValuesPage() {
  const supabase = await createClient();
  const [{ data: clientRows }, { data: watchRows }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, archived_at").eq("role", "client"),
    supabase
      .from("watches")
      .select("*, market_estimates(id, retail_estimate, retail_low, retail_high, by_andy, created_at)")
      .order("created_at", { ascending: false }),
  ]);
  const names = new Map((clientRows ?? []).filter((c) => !c.archived_at).map((c) => [c.id as string, (c.full_name || c.email) as string]));
  const rows = ((watchRows ?? []) as Row[]).filter((w) => names.has(w.client_id)).map((w) => ({ w, m: marketEstimate(w) }));
  const needed = rows.filter((r) => !r.m);
  // Longest since its last value first.
  const valued = rows.filter((r) => r.m).sort((a, b) => a.m!.estimate.created_at.localeCompare(b.m!.estimate.created_at));

  const item = ({ w, m }: (typeof rows)[number]) => {
    const review = m?.estimate.by_andy && daysOld(m.estimate.created_at) > REVIEW_DAYS;
    return (
      <li key={w.id} className="grid gap-x-10 gap-y-5 px-6 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,5fr)] lg:px-8">
        <div>
          <div className="eyebrow">{names.get(w.client_id)}</div>
          <Link href={`/admin/clients/${w.client_id}#watch-${w.id}`} className="mt-1 block font-serif text-xl leading-snug text-ink hover:text-brass-600">
            {w.brand} {w.model}
          </Link>
          <p className="mt-1 text-xs [overflow-wrap:anywhere] text-ink-soft">
            {[w.reference && `Ref. ${w.reference}`, w.year, w.condition, w.includes].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div>
          {m ? (
            <>
              <div className="font-serif text-lg tabular-nums text-ink">{formatRange(m.low, m.high)}</div>
              <div className={`mt-1 text-xs ${review ? "text-brass-600" : "text-ink-soft"}`}>
                {m.estimate.by_andy ? "Set by you" : "Automatic"}, {formatDate(m.date)}
                {review && ". Worth another look."}
              </div>
            </>
          ) : (
            <>
              <div className="font-serif text-lg italic text-brass-600">Needs a value</div>
              <div className="mt-1 text-xs text-ink-soft">Added {formatDate(w.created_at.slice(0, 10))}</div>
            </>
          )}
        </div>
        <ValueForm clientId={w.client_id} watchId={w.id} low={m?.low} high={m?.high} />
      </li>
    );
  };

  return (
    <div>
      <section className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow">Values</div>
          <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">What each piece is worth.</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
            The client sees the figure or range you set here, and the middle of it counts in their collection value. A value you set stays until
            you change it.
          </p>
        </div>
        <div className="sm:text-right">
          <div className="eyebrow">Collections under care</div>
          <div className="mt-1 font-serif text-3xl tabular-nums text-ink">{formatMoney(valued.reduce((s, r) => s + r.m!.mid, 0))}</div>
        </div>
      </section>

      <h2 className="eyebrow mb-4">Needs a value · {needed.length}</h2>
      {needed.length > 0 ? (
        <ul className="divide-y divide-brass-500/20 border hairline bg-cream-50">{needed.map(item)}</ul>
      ) : (
        <p className="border hairline bg-cream-50 px-6 py-8 font-serif text-lg italic text-ink-soft lg:px-8">Every watch has a value.</p>
      )}

      {valued.length > 0 && (
        <>
          <h2 className="eyebrow mt-12 mb-4">Valued · {valued.length}, oldest first</h2>
          <ul className="divide-y divide-brass-500/20 border hairline bg-cream-50">{valued.map(item)}</ul>
        </>
      )}
    </div>
  );
}

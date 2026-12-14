import { RecResponseButtons } from "@/components/RecResponseButtons";
import { WatchFrame } from "@/components/WatchFrame";
import { requireClient } from "@/lib/auth";
import { signFileUrls } from "@/lib/collection";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Recommendation } from "@/lib/types";

function RecCard({ rec, photo, firstName }: { rec: Recommendation; photo?: string; firstName: string }) {
  return (
    <article className="grid border hairline bg-cream-50 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex items-center border-b hairline bg-cream-100/70 p-6 md:border-r md:border-b-0 lg:p-8">
        <WatchFrame src={photo} alt={rec.description} className={`mx-auto w-full ${photo ? "max-w-sm" : "max-w-[10rem] opacity-90"}`} />
      </div>
      <div className="flex flex-col p-8 lg:p-10">
        <div className="eyebrow">Selected {formatDate(rec.created_at)}</div>
        <h2 className="mt-2 text-3xl leading-snug text-ink">{rec.description}</h2>
        {rec.price != null && <div className="mt-3 font-serif text-2xl tabular-nums text-ink">{formatMoney(rec.price)}</div>}

        <blockquote className="my-8 border-l-2 border-brass-400 pl-6">
          <div className="eyebrow mb-3">Why this fits you{firstName ? `, ${firstName}` : ""}</div>
          <p className="font-serif text-xl leading-relaxed text-ink">{rec.why_note}</p>
          <footer className="mt-4 font-serif text-lg italic text-brass-600">— Andy</footer>
        </blockquote>

        <div className="mt-auto">
          <RecResponseButtons id={rec.id} value={rec.response} />
        </div>
      </div>
    </article>
  );
}

/** A piece the client passed on: kept small, with the option to change their mind. */
function PastRow({ rec, photo }: { rec: Recommendation; photo?: string }) {
  return (
    <li className="flex flex-wrap items-start gap-6 py-7">
      <WatchFrame src={photo} alt={rec.description} ratio="aspect-square" matte="p-1" className="w-20 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="eyebrow">Selected {formatDate(rec.created_at)}</div>
        <h3 className="mt-1 font-serif text-xl leading-snug text-ink">{rec.description}</h3>
        {rec.price != null && <div className="mt-1 text-sm tabular-nums text-ink-soft">{formatMoney(rec.price)}</div>}
      </div>
      <div className="w-full sm:w-auto">
        <RecResponseButtons id={rec.id} value={rec.response} compact />
      </div>
    </li>
  );
}

export default async function SelectedForMePage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const { data } = await supabase
    .from("recommendations")
    .select("*")
    .eq("client_id", profile.id)
    .order("created_at", { ascending: false });
  const recs = (data ?? []) as Recommendation[];
  const urls = await signFileUrls(
    supabase,
    recs.map((r) => r.photo_path).filter((p): p is string => Boolean(p)),
    "recommendation-photos",
  );
  // Current = still open to the client (not yet answered, or marked interested). Past = passed on.
  const current = recs.filter((r) => r.response !== "pass");
  const past = recs.filter((r) => r.response === "pass");
  const firstName = profile.full_name.split(" ")[0];

  return (
    <div>
      <section className="mb-14 max-w-2xl">
        <div className="eyebrow">Selected For Me</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">Chosen with you in mind.</h1>
        <p className="mt-4 font-serif text-xl italic text-ink-soft">
          Pieces Andy has set aside for you personally. Let Andy know where you stand. Nothing is committed until you speak.
        </p>
      </section>

      {recs.length === 0 && (
        <p className="border hairline bg-cream-50 p-12 text-center font-serif text-xl italic text-ink-soft">
          When Andy finds something for you, it will appear here.
        </p>
      )}

      {current.length > 0 && (
        <section>
          <h2 className="eyebrow mb-6 border-b hairline pb-3">Current selections</h2>
          <div className="space-y-12">
            {current.map((r) => (
              <RecCard key={r.id} rec={r} photo={r.photo_path ? urls.get(r.photo_path) : undefined} firstName={firstName} />
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className={current.length > 0 ? "mt-20" : ""}>
          <h2 className="eyebrow border-b hairline pb-3">Past selections</h2>
          <p className="mt-3 text-sm text-ink-soft">Pieces you passed on. If you change your mind, Andy will hear about it.</p>
          <ul className="mt-2 divide-y divide-brass-500/25">
            {past.map((r) => (
              <PastRow key={r.id} rec={r} photo={r.photo_path ? urls.get(r.photo_path) : undefined} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

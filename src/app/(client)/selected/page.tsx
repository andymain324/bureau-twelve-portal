import { RecResponseButtons } from "@/components/RecResponseButtons";
import { WatchPlaceholder } from "@/components/WatchPlaceholder";
import { requireClient } from "@/lib/auth";
import { signFileUrls } from "@/lib/collection";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Recommendation } from "@/lib/types";

function RecCard({ rec, photo, firstName }: { rec: Recommendation; photo?: string; firstName: string }) {
  return (
    <article className="grid border hairline bg-cream-50 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="aspect-square md:aspect-auto md:min-h-[24rem]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={rec.description} className="h-full w-full object-cover" />
        ) : (
          <WatchPlaceholder label={rec.description} />
        )}
      </div>
      <div className="flex flex-col p-8 lg:p-10">
        <div className="eyebrow">Selected {formatDate(rec.created_at)}</div>
        <h2 className="mt-2 text-3xl leading-snug text-forest-900">{rec.description}</h2>
        {rec.price != null && <div className="mt-3 font-serif text-2xl tabular-nums text-forest-900">{formatMoney(rec.price)}</div>}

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
  const awaiting = recs.filter((r) => !r.response);
  const answered = recs.filter((r) => r.response);
  const firstName = profile.full_name.split(" ")[0];

  return (
    <div>
      <section className="mb-14 max-w-2xl">
        <div className="eyebrow">Selected For Me</div>
        <h1 className="mt-2 text-5xl leading-tight text-forest-900">Chosen with you in mind.</h1>
        <p className="mt-4 font-serif text-xl italic text-ink-soft">
          Pieces Andy has set aside for you personally. Let Andy know where you stand. Nothing is committed until you speak.
        </p>
      </section>

      {recs.length === 0 && (
        <p className="border hairline bg-cream-50 p-12 text-center font-serif text-xl italic text-ink-soft">
          When Andy finds something for you, it will appear here.
        </p>
      )}

      {awaiting.length > 0 && (
        <div className="space-y-12">
          {awaiting.map((r) => (
            <RecCard key={r.id} rec={r} photo={r.photo_path ? urls.get(r.photo_path) : undefined} firstName={firstName} />
          ))}
        </div>
      )}

      {answered.length > 0 && (
        <section className="mt-20">
          <h2 className="eyebrow mb-6 border-b hairline pb-3">Previously selected</h2>
          <div className="space-y-12">
            {answered.map((r) => (
              <RecCard key={r.id} rec={r} photo={r.photo_path ? urls.get(r.photo_path) : undefined} firstName={firstName} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

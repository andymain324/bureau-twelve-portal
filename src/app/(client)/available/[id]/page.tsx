import Link from "next/link";
import { InterestButton } from "@/components/InterestButton";
import { WatchGallery } from "@/components/WatchGallery";
import { requireClient } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { getPiece, interestMessage, pieceTitle } from "@/lib/inventory";
import { openInterestMessages } from "@/lib/inventory-sent";
import { createClient } from "@/lib/supabase/server";

const back = (
  <Link href="/available" className="text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink">
    Back to Available Now
  </Link>
);

export default async function PiecePage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireClient();
  const { id } = await params;
  const piece = await getPiece(id);

  if (!piece)
    return (
      <div>
        {back}
        <p className="mt-8 border hairline bg-cream-50 p-12 text-center font-serif text-xl italic text-ink-soft">
          {piece === null
            ? "This piece has found a new home. We may be able to find you another like it."
            : "The current selection is being refreshed. Please look again in a few minutes."}
        </p>
      </div>
    );

  const supabase = await createClient();
  const sent = (await openInterestMessages(supabase, profile.id)).has(interestMessage(piece));
  const title = pieceTitle(piece);
  const facts = [
    ["Reference", piece.reference],
    ["Year", piece.year ? String(piece.year) : null],
    ["Condition", piece.condition],
    ["Includes", piece.includes],
  ].filter((f): f is [string, string] => Boolean(f[1]));

  return (
    <div>
      {back}
      <article className="mt-6 grid border hairline bg-cream-50 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <WatchGallery title={title} photos={piece.photos.map((src, i) => ({ id: String(i), src, label: `photo ${i + 1}` }))} />
        <div className="flex flex-col p-8 lg:p-10">
          <div className="eyebrow">{piece.brand}</div>
          <h1 className="mt-2 text-3xl leading-snug text-ink lg:text-4xl">{piece.model}</h1>
          {piece.price != null ? (
            <div className="mt-4 font-serif text-2xl tabular-nums text-ink">{formatMoney(piece.price)}</div>
          ) : (
            <div className="mt-4 font-serif text-xl italic text-ink-soft">Price on request</div>
          )}

          {facts.length > 0 && (
            <dl className="mt-8 divide-y divide-brass-500/25 border-y hairline">
              {facts.map(([k, v]) => (
                <div key={k} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                  <dt className="eyebrow">{k}</dt>
                  <dd className="text-right text-sm text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-10">
            <InterestButton pieceId={piece.id} sent={sent} />
            {!sent && <p className="mt-3 text-xs text-ink-soft">Your note stays private between you and Bureau Twelve. Nothing is committed until you speak.</p>}
          </div>
          <p className="mt-auto pt-10 text-sm text-ink-soft">
            A question first?{" "}
            <Link href="/contact" className="border-b border-brass-400 text-ink hover:text-forest-800">
              Ask your concierge
            </Link>
          </p>
        </div>
      </article>
    </div>
  );
}

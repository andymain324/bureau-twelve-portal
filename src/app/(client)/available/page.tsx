import Link from "next/link";
import { InterestButton } from "@/components/InterestButton";
import { WatchFrame } from "@/components/WatchFrame";
import { requireClient } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { getInventory, interestMessage, pieceTitle, type InventoryPiece } from "@/lib/inventory";
import { openInterestMessages } from "@/lib/inventory-sent";
import { createClient } from "@/lib/supabase/server";

function PieceTile({ piece, sent }: { piece: InventoryPiece; sent: boolean }) {
  const href = `/available/${piece.id}`;
  return (
    <article className="flex h-full flex-col border hairline bg-cream-50 transition hover:border-brass-400">
      <Link href={href} className="block bg-cream-100/70 p-3 sm:p-5">
        <WatchFrame src={piece.photos[0]} alt={pieceTitle(piece)} className={piece.photos[0] ? "" : "mx-auto max-w-[42%] opacity-90"} />
      </Link>
      <div className="flex flex-1 flex-col p-4 sm:p-6">
        <Link href={href} className="group">
          <div className="eyebrow">{piece.brand}</div>
          <h2 className="mt-1 font-serif text-lg leading-snug text-ink group-hover:text-forest-800 sm:text-xl">{piece.model}</h2>
          <p className="mt-1 text-xs text-ink-soft">{[piece.reference && `Ref. ${piece.reference}`, piece.year].filter(Boolean).join(" · ")}</p>
        </Link>
        <div className="mt-5 border-t hairline pt-4">
          {piece.price != null ? (
            <div className="font-serif text-lg tabular-nums text-ink sm:text-xl">{formatMoney(piece.price)}</div>
          ) : (
            <div className="font-serif text-base italic text-ink-soft">Price on request</div>
          )}
          {(piece.condition || piece.includes) && (
            <div className="mt-1 text-xs text-ink-soft">{[piece.condition, piece.includes].filter(Boolean).join(" · ")}</div>
          )}
        </div>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-6">
          <InterestButton pieceId={piece.id} sent={sent} compact />
          <Link href={href} className="text-[0.6rem] tracking-[0.22em] uppercase text-brass-600 hover:text-ink">
            View details
          </Link>
        </div>
      </div>
    </article>
  );
}

export default async function AvailablePage() {
  const profile = await requireClient();
  const supabase = await createClient();
  const [pieces, sent] = await Promise.all([getInventory(), openInterestMessages(supabase, profile.id)]);

  return (
    <div>
      <section className="mb-14 max-w-2xl">
        <div className="eyebrow">Available Now</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">The current selection.</h1>
        <p className="mt-4 font-serif text-xl italic text-ink-soft">
          Andy&rsquo;s inventory as it stands today, kept up to date as pieces arrive and find new homes. If something catches your eye, let Andy know.
        </p>
      </section>

      {pieces === null && (
        <p className="border hairline bg-cream-50 p-12 text-center font-serif text-xl italic text-ink-soft">
          The current selection is being refreshed. Please look again in a few minutes.
        </p>
      )}
      {pieces?.length === 0 && (
        <p className="border hairline bg-cream-50 p-12 text-center font-serif text-xl italic text-ink-soft">
          Every piece has found a home for now. New arrivals will appear here.
        </p>
      )}
      {pieces && pieces.length > 0 && (
        <>
          <p className="eyebrow mb-6 border-b hairline pb-3">
            {pieces.length} {pieces.length === 1 ? "piece" : "pieces"}
          </p>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
            {pieces.map((p) => (
              <PieceTile key={p.id} piece={p} sent={sent.has(interestMessage(p))} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

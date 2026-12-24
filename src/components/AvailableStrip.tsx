import Link from "next/link";
import { WatchFrame } from "@/components/WatchFrame";
import { formatMoney } from "@/lib/format";
import { getInventory, pieceTitle } from "@/lib/inventory";

/** Home: a glimpse of what is available today. Quietly absent if the inventory can't be reached. */
export async function AvailableStrip() {
  const pieces = (await getInventory())?.filter((p) => p.photos.length).slice(0, 4) ?? [];
  if (!pieces.length) return null;
  return (
    <section>
      <div className="mb-6 flex items-baseline justify-between gap-4 border-b hairline pb-3">
        <h2 className="eyebrow">Available now</h2>
        <Link href="/available" className="-my-3 py-3 text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink">
          View all
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-4 md:gap-x-8">
        {pieces.map((p) => (
          <li key={p.id}>
            <Link href={`/available/${p.id}`} className="group block">
              <WatchFrame src={p.photos[0]} alt={pieceTitle(p)} className="transition group-hover:brightness-[1.03]" />
              <div className="eyebrow mt-4">{p.brand}</div>
              <div className="mt-1 font-serif leading-snug text-ink">{p.model}</div>
              <div className="mt-1 text-sm tabular-nums text-ink-soft">{p.price != null ? formatMoney(p.price) : "Price on request"}</div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

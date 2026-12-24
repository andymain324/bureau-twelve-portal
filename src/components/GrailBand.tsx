import Link from "next/link";
import { GrailDrawing } from "@/components/GrailDrawing";
import { formatDate, formatDay, formatMonth } from "@/lib/format";
import { grailLook } from "@/lib/grail";
import type { Grail } from "@/lib/types";

const button =
  "inline-block border border-brass-400/60 px-6 py-3.5 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 transition hover:border-brass-300 hover:text-cream-50";
const quiet = "py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 hover:text-cream-50";

/** Full width of the window, edge to edge, from inside the centred page column. */
export const FULL_BLEED = "mx-[calc(50%-50vw)] w-screen";

/** The Grail: one watch, given the full width of the page. */
export function GrailBand({ grail: g, page = false }: { grail: Grail; page?: boolean }) {
  const found = g.status === "found";
  const long = g.model.length > 22;
  const Title = page ? "h1" : "h2";
  return (
    <section className={`${FULL_BLEED} overflow-hidden bg-forest-950 text-cream-50`}>
      <div className="mx-auto grid max-w-6xl items-center px-6 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-14 lg:px-10">
        <div className="order-2 pb-16 md:order-1 md:py-16">
          <div className="eyebrow !text-brass-400">Your Grail</div>
          <Title
            className={`mt-4 text-balance break-words leading-[1.12] ${long ? "text-[2rem] sm:text-[2.6rem] lg:text-[3rem]" : "text-[2.4rem] sm:text-[3.2rem] lg:text-[4rem]"}`}
          >
            {g.model}
          </Title>
          <p className="mt-4 text-brass-300">
            {g.brand}
            {g.reference && <span className="text-cream-50/75">, ref. {g.reference}</span>}
          </p>
          <p className="mt-1 text-sm text-cream-50/75">{found ? `Found ${formatDate(g.found_on)}` : `Sought since ${formatMonth(g.sought_since)}`}</p>
          <div className="my-8 h-px w-16 bg-brass-500" />
          {g.andy_note ? (
            <>
              <div className="eyebrow !text-brass-400">Andy{g.note_on && `, ${formatDay(g.note_on)}`}</div>
              <p className="mt-3 max-w-md whitespace-pre-line font-serif text-[1.05rem] italic leading-[1.75] text-cream-100">{g.andy_note}</p>
            </>
          ) : (
            <p className="max-w-md font-serif text-[1.05rem] italic leading-[1.75] text-cream-100">
              {found
                ? "The one you waited for."
                : g.status === "trail"
                  ? "We are on the trail of one, and will write to you here when there is more to say."
                  : "The one you would wait for. We are looking, and will write to you here when there is something to say."}
            </p>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-2">
            {found ? (
              <>
                {g.watch_id && (
                  <Link href="/collection" className={button}>
                    See it in your collection
                  </Link>
                )}
                {!page && (
                  <Link href="/wishlist/grail" className={quiet}>
                    Name the next one
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link href="/contact?about=grail" className={button}>
                  {g.andy_note ? "Reply" : "Tell us more"}
                </Link>
                {!page && g.status === "sought" && (
                  <Link href="/wishlist/grail" className={quiet}>
                    Change
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
        <div className={`relative order-1 h-[25rem] self-stretch overflow-hidden md:order-2 md:overflow-visible md:h-auto ${page ? "md:min-h-[42rem]" : "md:min-h-[39rem]"}`}>
          <GrailDrawing
            {...grailLook(g)}
            found={found}
            className="absolute left-1/2 top-1/2 w-[20rem] max-w-none -translate-x-1/2 -translate-y-1/2 [mask-image:linear-gradient(#000_78%,transparent_88%)] md:left-0 md:w-[28rem] md:translate-x-0 md:[mask-image:none] lg:left-1/2 lg:-translate-x-1/2"
          />
        </div>
      </div>
    </section>
  );
}

/** Before a Grail is named: the question, quietly. */
export function GrailInvitation() {
  return (
    <section className={`${FULL_BLEED} overflow-hidden bg-forest-950 text-cream-50`}>
      <div className="relative mx-auto max-w-6xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="relative z-10 max-w-md">
          <div className="eyebrow !text-brass-400">Your Grail</div>
          <h2 className="mt-4 text-balance text-[2rem] leading-tight sm:text-[2.6rem]">Which watch would you wait for?</h2>
          <p className="mt-4 text-base leading-relaxed text-cream-50/80">Name the one above all the others. It has its own place here, and we begin looking.</p>
          <Link href="/wishlist/grail" className={`mt-8 ${button}`}>
            Name my Grail
          </Link>
        </div>
        <GrailDrawing
          drawing="classic"
          dial="silver"
          metal="steel"
          found={false}
          className="absolute -right-36 top-1/2 hidden w-[24rem] -translate-y-1/2 opacity-40 md:block lg:right-10"
        />
      </div>
    </section>
  );
}

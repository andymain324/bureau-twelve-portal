"use client";

import Link from "next/link";
import { useState } from "react";
import { closeMilestones } from "@/app/(client)/collection/record/actions";

/** A quiet card on Home when something new enters the record. Shown until the client closes or follows it. */
export function MilestoneCard({ ids, title, text, children }: { ids: string[]; title: string; text: string; children: React.ReactNode }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <section className="flex flex-col gap-8 border hairline bg-cream-50 px-7 py-10 sm:flex-row sm:items-center sm:gap-14 sm:px-12">
      <div className="w-36 shrink-0 sm:w-52">{children}</div>
      <div className="min-w-0">
        <div className="eyebrow">A new entry in your record</div>
        <h2 className="mt-2 text-[2rem] leading-tight text-ink sm:text-[2.4rem]">{title}</h2>
        <p className="mt-4 max-w-lg font-serif italic leading-[1.75] text-ink-soft">{text}</p>
        <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2">
          <Link
            href="/collection/record"
            onClick={() => void closeMilestones(ids)}
            className="border border-brass-600 px-6 py-3.5 text-[0.75rem] tracking-[0.18em] uppercase text-brass-700 hover:border-ink hover:text-ink"
          >
            View your record
          </Link>
          <button
            type="button"
            onClick={() => {
              setClosed(true);
              void closeMilestones(ids);
            }}
            className="py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink"
          >
            Close
          </button>
        </div>
      </div>
    </section>
  );
}

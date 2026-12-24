"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { askAndyToSetUp, finishWelcome } from "@/app/(client)/welcome-actions";

/** The dial fills as the guide goes on: two markers a step, and the hand reaches twelve on the last one. */
function Dial({ step, of }: { step: number; of: number }) {
  const hour = ((step + 1) / of) * 12;
  return (
    <svg viewBox="-60 -60 120 120" className="mx-auto h-32 w-32 sm:h-40 sm:w-40" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
        <rect
          key={h}
          x={-1.4}
          y={-54}
          width={2.8}
          height={h % 3 === 0 ? 13 : 9}
          transform={`rotate(${h * 30})`}
          className={`transition-colors duration-700 motion-reduce:transition-none ${h <= hour ? "fill-brass-300" : "fill-cream-50/15"}`}
        />
      ))}
      <g style={{ transform: `rotate(${hour * 30}deg)` }} className="transition-transform duration-700 ease-in-out motion-reduce:transition-none">
        <line y1={7} y2={-34} strokeWidth={1.6} strokeLinecap="round" className="stroke-brass-300" />
      </g>
      <circle r={3} className="fill-brass-300" />
    </svg>
  );
}

const STEPS = [
  {
    label: "My Collection",
    title: "Every piece you own, in one place.",
    text: "Photographs, papers and an estimated market value for each watch. Download it as a PDF whenever your insurer asks.",
  },
  {
    label: "Your intentions",
    title: "Keep, open to offers, or would trade.",
    text: "Mark how you feel about each watch and change it whenever you like. Only Andy sees it. When you are curious, request a cash offer with one tap.",
  },
  {
    label: "Selected For Me and Available",
    title: "Pieces worth your attention.",
    text: "Andy selects watches with you in mind and tells you why. You can also browse everything Bureau Twelve has available today.",
  },
  {
    label: "My Wishlist and Contact Andy",
    title: "Tell Andy what you’re looking for.",
    text: "Add the watches you hope to find and Andy will look out for them. For anything else, a note from Contact Andy goes to Andy alone.",
  },
];

/** One-time tour for a new client. It ends by inviting them to add their first watch. */
export function WelcomeGuide({ firstName, hasWatches }: { firstName: string; hasWatches: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = STEPS.length + 2;
  const last = step === total - 1;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => heading.current?.focus(), [step, asked]);

  async function leave(to?: string) {
    ref.current?.close();
    await finishWelcome();
    // Drops ?tour=1 as well, so a refresh doesn't start the guide again.
    if (to) router.push(to);
    else router.replace("/");
  }

  async function ask() {
    setBusy(true);
    const r = await askAndyToSetUp();
    setBusy(false);
    setError(r.error);
    if (!r.error) setAsked(true);
  }

  const page = step === 0 || last ? null : STEPS[step - 1];
  const primary =
    "min-h-12 bg-brass-300 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-forest-950 transition hover:bg-cream-50 disabled:opacity-50";
  const quiet = "min-h-11 px-3 text-[0.75rem] tracking-[0.16em] uppercase text-cream-50/75 hover:text-cream-50 disabled:opacity-50";

  return (
    <dialog
      ref={ref}
      aria-labelledby="welcome-title"
      onCancel={(e) => {
        e.preventDefault();
        void leave();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-forest-950 text-cream-50 backdrop:bg-forest-950"
    >
      <div className="mx-auto flex min-h-full max-w-xl flex-col px-6 py-6 text-center">
        <div className="flex min-h-11 justify-end">
          {!last && (
            <button type="button" onClick={() => leave()} className={quiet}>
              Skip
            </button>
          )}
        </div>
        <div className="pt-[6vh] pb-8">
          <Dial step={step} of={total} />
          <div className="eyebrow mt-10 !text-brass-300">{page?.label ?? "Private Client Suite"}</div>
          <h2 ref={heading} id="welcome-title" tabIndex={-1} className="mt-4 text-[1.9rem] leading-tight outline-none sm:text-[2.3rem]">
            {asked
              ? "Leave it with Andy."
              : step === 0
                ? `Welcome${firstName ? `, ${firstName}` : ""}.`
                : last
                  ? hasWatches
                    ? "Your suite is ready."
                    : "Now, your first watch."
                  : page!.title}
          </h2>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-cream-50/80">
            {asked
              ? "Andy knows you’d like a hand. Send your list however suits you, by text or email, and your collection will be recorded for you."
              : step === 0
                ? "This is your private suite at Bureau Twelve. Allow us a minute to show you around."
                : last
                  ? hasWatches
                    ? "Your collection is already here. Take a look, and add anything that’s missing."
                    : "A photo and the reference are all you need to begin. We’ll help with the details."
                  : page!.text}
          </p>
        </div>
        {error && <p role="alert" className="mb-4 text-sm text-brass-300">{error}</p>}
        <div className="mt-auto flex flex-col items-center gap-3 pb-4 sm:mt-6">
          {asked ? (
            <button type="button" onClick={() => leave()} className={`${primary} w-full sm:w-auto`}>
              Enter your suite
            </button>
          ) : last ? (
            <>
              <button type="button" onClick={() => leave(hasWatches ? "/collection" : "/collection?add=1")} className={`${primary} w-full sm:w-auto`}>
                {hasWatches ? "View my collection" : "Add my first watch"}
              </button>
              {!hasWatches && (
                <button type="button" disabled={busy} onClick={ask} className={quiet}>
                  {busy ? "One moment…" : "I’d rather Andy did it for me"}
                </button>
              )}
              <button type="button" onClick={() => leave()} className={quiet}>
                Look around first
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setStep(step + 1)} className={`${primary} w-full sm:w-auto`}>
                {step === 0 ? "Show me around" : "Continue"}
              </button>
              <button type="button" onClick={() => setStep(step - 1)} className={`${quiet} ${step === 0 ? "invisible" : ""}`}>
                Back
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

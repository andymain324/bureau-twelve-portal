"use client";

import { useActionState, useEffect, useState } from "react";
import { sendContactRequest, type ContactState } from "@/app/(client)/contact/actions";
import { inputClass } from "@/components/WishForm";

type Choice = "question" | "cash_offer" | "trade";
type WatchOption = { id: string; label: string };

const CHOICES: { type: Choice; title: string; line: string; prompt: string; watchLabel?: string }[] = [
  {
    type: "question",
    title: "Ask a question",
    line: "About a piece, a reference, servicing, anything at all.",
    prompt: "What would you like to ask?",
  },
  {
    type: "cash_offer",
    title: "Request a cash offer",
    line: "A discreet, no-obligation offer on a piece you own.",
    prompt: "Anything we should know: condition, timing, what you hope for.",
    watchLabel: "Which piece?",
  },
  {
    type: "trade",
    title: "Discuss a trade",
    line: "Trade a piece from your collection toward something new.",
    prompt: "What would you trade, and what are you hoping to move toward?",
    watchLabel: "Piece you'd trade",
  },
];

export function ContactForm({ watches, opening }: { watches: WatchOption[]; /** Opens "Ask a question" with these first words. */ opening?: string }) {
  const [choice, setChoice] = useState<Choice | null>(opening ? "question" : null);
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactRequest, { error: null, sent: null });
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    // Close the form once a note has been sent successfully.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (state.sent) setChoice(null);
  }, [state]);
  const active = CHOICES.find((c) => c.type === choice);
  const justSent = state.sent && !pending;

  return (
    <div>
      <div className="grid gap-6 md:grid-cols-3">
        {CHOICES.map((c) => {
          const on = choice === c.type;
          return (
            <button
              key={c.type}
              onClick={() => {
                setChoice(c.type);
                setFormKey((k) => k + 1);
              }}
              aria-pressed={on}
              className={`group border p-8 text-left transition ${
                on ? "border-forest-900 bg-forest-900 text-cream-50" : "hairline bg-cream-50 hover:border-brass-500"
              }`}
            >
              <div className={`text-2xl font-serif ${on ? "text-cream-50" : "text-ink"}`}>{c.title}</div>
              <p className={`mt-2 text-sm ${on ? "text-cream-50/70" : "text-ink-soft"}`}>{c.line}</p>
              <div className={`mt-6 text-[0.72rem] tracking-[0.18em] uppercase ${on ? "text-brass-300" : "text-brass-600"}`}>
                {on ? "Selected" : "Choose"}
              </div>
            </button>
          );
        })}
      </div>

      {justSent && !active && (
        <p className="mt-10 border hairline bg-cream-50 p-8 text-center font-serif text-xl italic text-forest-800">
          Thank you. We have your note and will be in touch personally.
        </p>
      )}

      {active && (
        <form
          key={formKey}
          action={action}
          className="mt-10 border hairline bg-cream-50 p-8 lg:p-10"
        >
          <input type="hidden" name="type" value={active.type} />
          <h2 className="text-2xl text-ink">{active.title}</h2>
          {active.watchLabel && (
            <label className="mt-6 block max-w-md">
              <span className="eyebrow">{active.watchLabel}</span>
              <select name="watch_id" defaultValue="" className={`${inputClass} cursor-pointer`}>
                <option value="">Not one of my listed pieces / not sure yet</option>
                {watches.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="mt-6 block">
            <span className="eyebrow">Your message</span>
            <textarea name="message" required rows={5} maxLength={5000} placeholder={active.prompt} defaultValue={active.type === "question" ? opening : undefined} autoFocus={Boolean(opening)} className={inputClass} />
          </label>
          {state.error && <p className="mt-4 text-sm text-red-800">{state.error}</p>}
          <div className="mt-8 flex items-center gap-6">
            <button
              disabled={pending}
              className="bg-forest-900 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50"
            >
              {pending ? "Sending…" : "Send"}
            </button>
            <button type="button" onClick={() => setChoice(null)} className="text-[0.72rem] tracking-[0.2em] uppercase text-ink-soft hover:text-ink">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

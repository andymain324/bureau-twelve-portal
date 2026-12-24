import { formatMoney } from "@/lib/format";
import type { Milestone } from "@/lib/types";

// The steps of "Your record". The database records when each is reached (private.update_milestones in
// supabase/migrations): change the numbers there too.

export const PIECE_STEPS = [
  { at: 1, name: "The first piece", count: "One piece" },
  { at: 3, name: "Three pieces", count: "Three pieces" },
  { at: 6, name: "Half a dozen", count: "Six pieces" },
  { at: 12, name: "The full dial", count: "Twelve pieces" },
  { at: 24, name: "Twice round", count: "Twenty-four pieces" },
];

export const VALUE_STEPS = [20_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000];

/** "$250,000", "$2 million". */
export const stepMoney = (n: number) => (n >= 1_000_000 ? `$${n / 1_000_000} million` : formatMoney(n));

const sealFigure = (n: number) => (n >= 1_000_000 ? `$${n / 1_000_000}M` : `$${n / 1000}k`);

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
export const piecesInWords = (n: number) => (n === 6 ? "Half a dozen" : n === 12 ? "A dozen" : (WORDS[n] ?? String(n))) + (n === 1 ? " piece" : " pieces");

const highest = (list: Milestone[], kind: Milestone["kind"]) =>
  list.filter((m) => m.kind === kind).reduce<Milestone | null>((top, m) => (!top || Number(m.threshold) > Number(top.threshold) ? m : top), null);

export const highestValue = (list: Milestone[]) => {
  const m = highest(list, "value");
  return m ? Number(m.threshold) : null;
};

/** The one card that announces everything not yet seen, or null. `modelOf` names the watch that got them there. */
export function announcement(list: Milestone[], modelOf: (watchId: string | null) => string | null) {
  const unseen = list.filter((m) => !m.seen_at);
  if (unseen.length === 0) return null;
  const pieces = highest(unseen, "pieces");
  const value = highest(unseen, "value");
  const ids = unseen.map((m) => m.id);
  const passed = value ? stepMoney(Number(value.threshold)) : null;

  if (!pieces) {
    const model = modelOf(value!.watch_id);
    return { ids, pieces: null, figure: sealFigure(Number(value!.threshold)), title: `${passed}.`, text: `${model ? `With your ${model}, the` : "The"} estimated value of your collection has passed ${passed}.` };
  }
  const n = Number(pieces.threshold);
  const model = modelOf(pieces.watch_id);
  const lead: Record<number, string> = {
    1: model ? `Your ${model} opens the record. Every watch you add sets another hour on the dial.` : "Your record is open. Every watch you add sets another hour on the dial.",
    3: `${model ? `Your ${model} is the third piece in the collection.` : "There are three pieces in your collection."} A quarter of the dial is set.`,
    6: `${model ? `Your ${model} is the sixth piece in the collection.` : "There are six pieces in your collection."} Half the dial is set.`,
    12: `${model ? `Your ${model} is the twelfth piece in the collection.` : "There are twelve pieces in your collection."} One for every hour.`,
    24: `${model ? `Your ${model} is the twenty-fourth piece in the collection.` : "There are twenty-four pieces in your collection."} Twice round the dial.`,
  };
  return {
    ids,
    pieces: n,
    figure: "",
    title: `${PIECE_STEPS.find((s) => s.at === n)?.name ?? piecesInWords(n)}.`,
    text: `${lead[n] ?? ""}${passed ? ` Its estimated value has passed ${passed}.` : ""}`.trim(),
  };
}

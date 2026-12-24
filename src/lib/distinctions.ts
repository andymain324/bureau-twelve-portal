// The twelve distinctions on "Your record": one mark for each kind of watch in a collection.
// The keys are checked by the database (watches.complications); the engravings are in public/marks.

export const DISTINCTIONS = [
  { key: "chronograph", name: "Chronograph", line: "Measures elapsed time" },
  { key: "gmt", name: "GMT", line: "A second time zone, always in view" },
  { key: "moon", name: "Moon Phase", line: "Follows the moon across the month" },
  { key: "diver", name: "Diver", line: "Built for time under water" },
  { key: "shaped", name: "Shaped Case", line: "Anything but round" },
  { key: "annual", name: "Annual Calendar", line: "Needs setting once a year, at the end of February" },
  { key: "world", name: "World Time", line: "Every time zone, read at a glance" },
  { key: "perpetual", name: "Perpetual Calendar", line: "Knows the leap years" },
  { key: "split", name: "Split Seconds", line: "Times two runners at once" },
  { key: "openworked", name: "Openworked", line: "The movement, laid bare" },
  { key: "tourbillon", name: "Tourbillon", line: "The escapement in its turning cage" },
  { key: "repeater", name: "Minute Repeater", line: "Tells the time by chime" },
] as const;

export type Distinction = (typeof DISTINCTIONS)[number]["key"];

type Described = { model: string; specs?: string | null };

// What gives each one away in a model name or in the details line. Deliberately cautious: a missing mark is
// quickly added by Andy, a wrong one looks careless.
const SIGNS: Record<Distinction, RegExp> = {
  chronograph: /\bchronographe?\b|\bchrono\b|\bdaytona\b|\bspeedmaster\b|\bflyback\b|\brattrapante\b|\bsplit[- ]seconds?\b/i,
  gmt: /\bgmt\b|\bdual[- ]time\b|\bsecond time zone\b|\btravel time\b|\bexplorer ii\b|\bsky-?dweller\b/i,
  moon: /\bmoon[- ]?phases?\b|\bphases? de lune\b|\bpanomaticlunar\b|\bquanti[eè]me complet\b/i,
  diver: /\bdiver'?s?\b|\bdive watch\b|\bsubmariner\b|\bsea-?dweller\b|\bdeepsea\b|\bfifty fathoms\b|\bblack bay\b|\bpelagos\b|\bsuperocean\b/i,
  shaped: /\btank\b|\bsantos\b|\breverso\b|\bdrive de cartier\b|\bmonaco\b|\bcubitus\b|\brectangular\b|\bsquare case\b|\btonneau\b|\bcushion\b/i,
  annual: /\bannual calendar\b|\bquanti[eè]me annuel\b|\bsky-?dweller\b/i,
  world: /\bworld[- ]?tim(?:e|er)\b|\bheures? universelles?\b|\bworldtimer\b/i,
  perpetual: /\bperpetual calendar\b|\bquanti[eè]me perp[eé]tuel\b/i,
  split: /\brattrapante\b|\bsplit[- ]seconds?\b/i,
  openworked: /\bopen[- ]?worked\b|\bskeleton(?:ised|ized)?\b|\bsquelette\b/i,
  tourbillon: /\btourbillon\b/i,
  repeater: /\bminute repeater\b|\br[eé]p[eé]tition minutes?\b/i,
};

/** Distinctions that can be read from a watch's model and details. */
export function detectDistinctions(w: Described): Distinction[] {
  const text = `${w.model} ${w.specs ?? ""}`;
  return DISTINCTIONS.map((d) => d.key).filter((k) => SIGNS[k].test(text));
}

/** What a watch carries: Andy's own list if he has set one, otherwise what its description says. */
export const watchDistinctions = (w: Described & { complications?: string[] | null }): Distinction[] =>
  w.complications ? DISTINCTIONS.map((d) => d.key).filter((k) => w.complications!.includes(k)) : detectDistinctions(w);

/** All twelve in order, each with the watches that hold it. */
export function collectionDistinctions<W extends Described & { complications?: string[] | null }>(watches: W[]) {
  const held = watches.map((w) => ({ w, keys: watchDistinctions(w) }));
  return DISTINCTIONS.map((d) => ({ ...d, watches: held.filter((h) => h.keys.includes(d.key)).map((h) => h.w) }));
}

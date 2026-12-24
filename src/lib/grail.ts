import { detectDistinctions } from "@/lib/distinctions";
import type { Grail, GrailDial, GrailDrawingStyle, GrailMetal, GrailStatus } from "@/lib/types";

export const GRAIL_STATUS_LABEL: Record<GrailStatus, string> = { sought: "Being sought", trail: "On the trail", found: "Found" };
export const DRAWING_LABEL: Record<GrailDrawingStyle, string> = {
  classic: "Classic, small seconds",
  chronograph: "Chronograph",
  diver: "Diver",
  gmt: "GMT",
  calendar: "Calendar, moon phase",
  rectangular: "Rectangular",
};
export const DIAL_LABEL: Record<GrailDial, string> = {
  blue: "Blue",
  black: "Black",
  silver: "Silver or white",
  green: "Green",
  champagne: "Champagne",
  brown: "Brown",
  grey: "Grey",
};
export const METAL_LABEL: Record<GrailMetal, string> = { steel: "Steel, platinum or white gold", gold: "Yellow gold", rose: "Rose gold" };

const DIAL_SIGNS: [GrailDial, RegExp][] = [
  ["blue", /\bblue?\b|\bbleu\b/i],
  ["green", /\bgreen\b|\bvert\b/i],
  ["champagne", /\bchampagne\b|\bsalmon\b/i],
  ["brown", /\bbrown\b|\bchocolate\b/i],
  ["grey", /\bgr[ae]y\b|\bslate\b|\banthracite\b/i],
  ["silver", /\bsilver(?:ed)?\b|\bwhite dial\b|\bopaline\b|\bpanda\b/i],
  ["black", /\bblack\b/i],
];

/** How the Grail is drawn: what Andy chose, otherwise the closest match to its name. */
export function grailLook(g: Pick<Grail, "brand" | "model" | "drawing" | "dial" | "metal">) {
  // "Black Bay" is a name, not a dial.
  const text = `${g.brand} ${g.model}`.replace(/\bblack bay\b/i, "");
  const kinds = detectDistinctions(g);
  const has = (...k: string[]) => kinds.some((x) => k.includes(x));
  const drawing: GrailDrawingStyle =
    g.drawing ??
    (has("shaped") ? "rectangular"
      : has("chronograph", "split") ? "chronograph"
      : has("diver") ? "diver"
      : has("annual", "perpetual", "moon") ? "calendar"
      : has("gmt", "world") ? "gmt"
      : "classic");
  return {
    drawing,
    dial: g.dial ?? DIAL_SIGNS.find(([, re]) => re.test(text))?.[0] ?? (drawing === "classic" || drawing === "calendar" || drawing === "rectangular" ? "silver" : "black"),
    metal: g.metal ?? (/\b(?:rose|pink|red) gold\b|\beverose\b/i.test(text) ? "rose" : /\byellow gold\b/i.test(text) ? "gold" : "steel"),
  } satisfies { drawing: GrailDrawingStyle; dial: GrailDial; metal: GrailMetal };
}

/** The Grail to show: the one being sought, otherwise the last one found. */
export function currentGrail(list: Grail[]) {
  return (
    list.find((g) => g.status !== "found") ??
    [...list].sort((a, b) => (b.found_on ?? "").localeCompare(a.found_on ?? "") || b.created_at.localeCompare(a.created_at))[0] ??
    null
  );
}

// Andy's standard wording (Dec 14 2026). The short `value` is what's stored and shown on cards;
// `label` is the fuller description shown in the dropdown.

export const CONDITIONS = [
  { value: "New / Unworn", label: "New / Unworn" },
  { value: "Excellent", label: "Excellent (No signs of visible wear)" },
  { value: "Very Good", label: "Very Good (Minimal signs of visible wear)" },
  { value: "Good", label: "Good (Visible signs of wear, no damage)" },
  { value: "Fair", label: "Fair (Significant wear / damage)" },
  { value: "Poor", label: "Poor (Significant damage / Not working)" },
] as const;

export const INCLUDES = [
  { value: "Complete Original Set", label: "Complete Original Set" },
  {
    value: "Box & Papers",
    label: "Box & Papers (May be missing tags or booklets but includes the box and original manufacturer's warranty card)",
  },
  { value: "Papers Only", label: "Papers Only (original manufacturer's warranty card)" },
  { value: "Box Only", label: "Box Only" },
  { value: "Naked / Watch Only", label: "Naked / Watch Only" },
] as const;

const includeValues: readonly string[] = INCLUDES.map((i) => i.value);
/** Only Andy's listed options are accepted for "Includes" (the database checks this too). */
export const cleanIncludes = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return includeValues.includes(s) ? s : null;
};

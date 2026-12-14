import { CONDITIONS, INCLUDES } from "@/lib/watch-options";

/** Condition + Includes dropdowns, shared by the client and admin watch forms. */
export function WatchOptionSelects({
  condition,
  includes,
  selectClass,
}: {
  condition?: string | null;
  includes?: string | null;
  selectClass: string;
}) {
  // Older free-text conditions stay selectable so editing a watch never loses them.
  const legacy = condition && !CONDITIONS.some((c) => c.value === condition) ? condition : null;
  return (
    <>
      <label className="block">
        <span className="eyebrow">Condition</span>
        <select name="condition" defaultValue={condition ?? ""} className={selectClass}>
          <option value="">Choose…</option>
          {legacy && <option value={legacy}>{legacy}</option>}
          {CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="eyebrow">Includes</span>
        <select name="includes" defaultValue={includes ?? ""} className={selectClass}>
          <option value="">Choose…</option>
          {INCLUDES.map((i) => (
            <option key={i.value} value={i.value}>
              {i.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

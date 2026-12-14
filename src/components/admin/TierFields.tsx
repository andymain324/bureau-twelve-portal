"use client";

import { useState } from "react";
import type { Tier } from "@/lib/types";
import { adminInput } from "./ui";

/** Client Tier picker. Only members of The Twelve carry a number (1–12), so the number field appears only for them. */
export function TierFields({ tier, number, taken = [] }: { tier?: Tier; number?: number | null; taken?: number[] }) {
  const [value, setValue] = useState<Tier>(tier === "the_twelve" ? "the_twelve" : "client");
  const free = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => n === number || !taken.includes(n));
  return (
    <>
      <label className="block">
        <span className="eyebrow">Client tier</span>
        <select name="tier" value={value} onChange={(e) => setValue(e.target.value as Tier)} className={adminInput}>
          <option value="client">Private Client</option>
          <option value="the_twelve">The Twelve</option>
        </select>
      </label>
      {value === "the_twelve" && (
        <label className="block">
          <span className="eyebrow">Number in The Twelve</span>
          <select name="member_number" defaultValue={number ?? free[0] ?? ""} className={adminInput}>
            {free.map((n) => (
              <option key={n} value={n}>
                No. {n}
              </option>
            ))}
          </select>
          {free.length === 0 && <span className="mt-1 block text-xs text-red-800">All twelve places are taken.</span>}
        </label>
      )}
    </>
  );
}

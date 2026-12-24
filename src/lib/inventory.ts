import "server-only";
import { unstable_cache } from "next/cache";

/**
 * Andy's live inventory, read from Watchtrack (the system he already uses for stock, invoices and
 * agreements), so nothing is ever entered twice.
 *
 * Watchtrack has no official API. This reads the same public data feed that powers Andy's public
 * live inventory page (watchtrack.com/inventory/<handle>), so it only ever contains what Andy has
 * already chosen to show publicly there: no costs, no owners, no hidden pieces. If Watchtrack ever
 * changes that feed, the page shows a quiet "being refreshed" note instead of breaking.
 */

const HANDLE = process.env.WATCHTRACK_HANDLE || "bureau-twelve-timepieces";
const BASE = "https://watchtrack.com/api/";
/** How long a fetched copy is reused before asking Watchtrack again (seconds). */
const REFRESH_SECONDS = 300;

export type InventoryPiece = {
  id: string;
  brand: string;
  model: string;
  reference: string | null;
  year: number | null;
  condition: string | null;
  includes: string | null;
  price: number | null;
  photos: string[];
};

type FeedImage = { url?: string | null; order?: number | null };
type FeedRow = {
  images?: FeedImage[] | null;
  item?: {
    id?: string;
    sold?: boolean;
    selectedOptions?: string[] | null;
    listing?: {
      id?: string;
      condition?: string | null;
      includedItems?: string | null;
      inventoryPrice?: number | null;
      price?: number | null;
      watchDetails?: {
        brand?: string | null;
        model?: string | null;
        name?: string | null;
        friendlyReferenceNumber?: string | null;
        year?: number | null;
        image?: string | null;
      } | null;
    } | null;
  } | null;
};

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
/** Watchtrack title-cases model names ("Heritage Ii"): restore roman numerals. */
const numerals = (s: string) => s.replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (m) => m.toUpperCase());
const safeUrl = (u: string | null | undefined) => {
  const v = clean(u);
  return /^https:\/\//.test(v) ? v : null;
};

/** Watchtrack's own wording, softened to the portal's voice. */
const INCLUDES: Record<string, string> = {
  "watch with original box and papers": "Box and papers",
  "watch with original box": "Box only",
  "watch with original papers": "Papers only",
  "watch only": "Watch only",
};
const CONDITION: Record<string, string> = { "brand new": "Unworn", "pre-owned": "Pre-owned" };

function toPiece(row: FeedRow): InventoryPiece | null {
  const item = row.item;
  const l = item?.listing;
  const w = l?.watchDetails;
  const id = clean(item?.id ?? l?.id);
  const brand = clean(w?.brand);
  const model = numerals(clean(w?.model) || clean(w?.name));
  if (!id || !brand || item?.sold) return null;
  // Only show the details Andy ticked for his public page.
  const shown = new Set(item?.selectedOptions ?? ["Reference Number", "Price", "Condition", "Included Items", "Year"]);
  const price = Number(l?.inventoryPrice || l?.price || 0);
  const photos = (row.images ?? [])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((i) => safeUrl(i.url))
    .filter((u): u is string => Boolean(u));
  const fallback = safeUrl(w?.image);
  if (!photos.length && fallback) photos.push(fallback);
  const cond = clean(l?.condition);
  const inc = clean(l?.includedItems);
  return {
    id,
    brand,
    model,
    reference: shown.has("Reference Number") ? clean(w?.friendlyReferenceNumber) || null : null,
    year: shown.has("Year") && w?.year && w.year > 1800 ? w.year : null,
    condition: shown.has("Condition") && cond ? (CONDITION[cond.toLowerCase()] ?? cond) : null,
    includes: shown.has("Included Items") && inc ? (INCLUDES[inc.toLowerCase()] ?? inc) : null,
    price: shown.has("Price") && price > 0 ? price : null,
    photos: [...new Set(photos)],
  };
}

async function fetchFeed(): Promise<InventoryPiece[]> {
  const info = await fetch(`${BASE}getliveinventoryinfo?handle=${encodeURIComponent(HANDLE)}`, { cache: "no-store" });
  if (!info.ok) throw new Error(`Watchtrack store info ${info.status}`);
  const store = (await info.json()) as { enabled?: boolean; storeId?: string };
  if (!store.enabled || !store.storeId) throw new Error("Watchtrack live inventory is switched off");

  const pieces: InventoryPiece[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await fetch(`${BASE}retrieveliveinventorydata`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId: store.storeId, handle: HANDLE, page, filter: {}, exportingCsv: false, token: "" }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Watchtrack inventory ${res.status}`);
    const data = (await res.json()) as { item1?: FeedRow[]; item2?: number };
    for (const row of data.item1 ?? []) {
      const p = toPiece(row);
      if (p && !pieces.some((x) => x.id === p.id)) pieces.push(p);
    }
    if (!data.item1?.length || page >= (data.item2 ?? 1)) break;
  }
  return pieces;
}

const cachedFeed = unstable_cache(fetchFeed, ["watchtrack-inventory", HANDLE], {
  revalidate: REFRESH_SECONDS,
  tags: ["inventory"],
});

/** The current inventory, or null if Watchtrack could not be reached right now. */
export async function getInventory(): Promise<InventoryPiece[] | null> {
  try {
    return await cachedFeed();
  } catch (e) {
    console.error("Inventory feed unavailable:", e);
    return null;
  }
}

export async function getPiece(id: string): Promise<InventoryPiece | null | undefined> {
  const all = await getInventory();
  if (!all) return undefined; // feed unavailable
  return all.find((p) => p.id === id) ?? null; // null = sold or withdrawn
}

export const pieceTitle = (p: Pick<InventoryPiece, "brand" | "model">) => `${p.brand} ${p.model}`.trim();

/** The note Andy receives when a client says they're interested. Also used to show "already sent". */
export const interestMessage = (p: InventoryPiece) =>
  `I'm interested in the ${pieceTitle(p)}${p.reference ? ` (Ref. ${p.reference})` : ""} from your current inventory.`;

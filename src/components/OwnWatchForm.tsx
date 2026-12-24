"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addOwnWatch, recordOwnWatchFile } from "@/app/(client)/actions";
import { ReferenceLookupButton } from "@/components/ReferenceLookupButton";
import { WatchOptionSelects } from "@/components/WatchOptionSelects";
import { inputClass } from "@/components/WishForm";
import { preparePhoto } from "@/lib/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import type { Watch } from "@/lib/types";

const MAX_PHOTOS = 6;
const MAX_MB = 20;

/** The fields a client may fill in for a piece they own. Valuations stay with Andy. */
export function OwnWatchFields({ w }: { w?: Watch }) {
  return (
    <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      <label className="block sm:col-span-2">
        <span className="eyebrow">Reference</span>
        <input autoComplete="off" name="reference" maxLength={60} defaultValue={w?.reference ?? ""} placeholder="e.g. 126610LN, if you know it" className={inputClass} />
      </label>
      <ReferenceLookupButton />
      <label className="block">
        <span className="eyebrow">Brand *</span>
        <input autoComplete="off" name="brand" required maxLength={80} defaultValue={w?.brand} placeholder="e.g. Rolex" className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">Model *</span>
        <input autoComplete="off" name="model" required maxLength={120} defaultValue={w?.model} placeholder="e.g. Submariner Date" className={inputClass} />
      </label>
      <label className="block sm:col-span-2">
        <span className="eyebrow">Details</span>
        <input autoComplete="off" name="specs" maxLength={400} defaultValue={w?.specs ?? ""} placeholder="Case size, material, movement" className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">Year</span>
        <input autoComplete="off" name="year" inputMode="numeric" maxLength={4} defaultValue={w?.year ?? ""} placeholder="e.g. 2021" className={inputClass} />
      </label>
      <label className="block">
        <span className="eyebrow">Date you bought it</span>
        <input autoComplete="off" name="purchase_date" type="date" defaultValue={w?.purchase_date ?? ""} className={inputClass} />
      </label>
      <WatchOptionSelects condition={w?.condition} includes={w?.includes} selectClass={inputClass} />
    </div>
  );
}

const buttonClass = "min-h-12 bg-forest-900 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50";

type Picked = { file: File; url: string };

/** "Add a piece you own": the watch and its photographs in one step. */
export function OwnWatchForm({ clientId, startOpen = false }: { clientId: string; startOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<{ id: string; name: string; missed: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  function pick(list: FileList | null) {
    const chosen = [...(list ?? [])];
    const good = chosen.filter((f) => f.type.startsWith("image/") && f.size <= MAX_MB * 1024 * 1024);
    const room = MAX_PHOTOS - photos.length;
    setError(
      good.length < chosen.length
        ? `Photographs only, up to ${MAX_MB} MB each.`
        : good.length > room
          ? `Up to ${MAX_PHOTOS} photographs for now. You can add more once it’s saved.`
          : null,
    );
    const next = good.slice(0, room).map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { file, url };
    });
    setPhotos((p) => [...p, ...next]);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setBusy("Adding…");
    setError(null);
    try {
      const r = await addOwnWatch(data);
      if (r.error || !r.id) return setError(r.error ?? "Could not add the watch. Please try again.");
      let missed = 0;
      for (const [i, p] of photos.entries()) {
        setBusy(photos.length > 1 ? `Saving photograph ${i + 1} of ${photos.length}…` : "Saving your photograph…");
        try {
          const file = await preparePhoto(p.file);
          const path = `${clientId}/${r.id}/${crypto.randomUUID()}.${file.type === "image/jpeg" ? "jpg" : "img"}`;
          const { error: up } = await createBrowserSupabase().storage.from("watch-files").upload(path, file, { contentType: file.type });
          if (up || (await recordOwnWatchFile(r.id, "photo", "Photo", path)).error) missed++;
        } catch {
          missed++;
        }
      }
      setAdded({ id: r.id, name: `${data.get("brand")} ${data.get("model")}`.trim(), missed });
      setPhotos([]);
      router.refresh();
      requestAnimationFrame(() => box.current?.scrollIntoView({ block: "center" }));
    } catch {
      setError("The connection dropped. Please check your collection before trying again.");
    } finally {
      setBusy(null);
    }
  }

  if (added)
    return (
      <div ref={box} role="status" className="border hairline bg-cream-50 p-8 text-center lg:p-12">
        <h2 className="text-2xl text-ink">{added.name} is in your collection.</h2>
        <p className="mx-auto mt-3 max-w-md text-base text-ink-soft">
          {added.missed > 0
            ? "The watch is saved, but not every photograph came through. You can add them again from its card."
            : "We’ll prepare a market estimate, and it will appear on its card once it’s ready."}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button type="button" onClick={() => { setAdded(null); setOpen(true); }} className={buttonClass}>
            Add another
          </button>
          <Link href={`/collection?view=list#watch-${added.id}`} onClick={() => { setAdded(null); setOpen(false); }} className="flex min-h-11 items-center px-4 text-[0.75rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink">
            See it in my collection
          </Link>
        </div>
      </div>
    );

  if (!open)
    return (
      <div className="text-center">
        <button type="button" onClick={() => setOpen(true)} className="min-h-12 border border-forest-900 px-8 py-3 text-[0.75rem] tracking-[0.18em] uppercase text-ink transition hover:bg-forest-900 hover:text-brass-300">
          Add a watch
        </button>
      </div>
    );

  return (
    <form onSubmit={submit} className="border hairline bg-cream-50 p-6 sm:p-8 lg:p-10">
      <h2 className="text-2xl text-ink">Add a watch</h2>
      <p className="mt-2 text-base text-ink-soft">Enter the reference and we&rsquo;ll fill in the rest. Only brand and model are needed; everything else can wait.</p>

      <div className="mt-8">
        <span className="eyebrow">Photographs</span>
        <div className="mt-3 flex flex-wrap gap-3">
          {photos.map((p) => (
            <div key={p.url} className="relative h-28 w-24 bg-cream-100 p-1 shadow-[inset_0_0_0_1px_rgba(169,142,112,0.25)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="Your photograph" className="h-full w-full object-cover" />
              <button
                type="button"
                disabled={!!busy}
                onClick={() => setPhotos((all) => all.filter((x) => x.url !== p.url))}
                className="absolute inset-x-1 bottom-1 bg-forest-950/85 py-1.5 text-[0.7rem] tracking-[0.12em] uppercase text-brass-300"
              >
                Remove
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => fileRef.current?.click()}
              className="h-28 min-w-24 border border-dashed border-brass-500/60 px-4 text-[0.75rem] tracking-[0.14em] uppercase text-brass-600 transition hover:border-brass-600 hover:text-ink"
            >
              {photos.length ? "Add more" : "Add photos"}
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" aria-label="Choose photographs" onChange={(e) => pick(e.target.files)} />
        <p className="mt-3 font-serif text-sm italic text-ink-soft">Natural light, plain surface, straight on. We&rsquo;ll take care of the rest.</p>
      </div>

      <div className="mt-8">
        <OwnWatchFields />
      </div>
      {error && <p role="alert" className="mt-6 text-sm text-red-800">{error}</p>}
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <button disabled={!!busy} className={buttonClass}>
          {busy ?? "Add to my collection"}
        </button>
        <button type="button" disabled={!!busy} onClick={() => setOpen(false)} className="min-h-11 text-[0.75rem] tracking-[0.16em] uppercase text-ink-soft hover:text-ink">
          Close
        </button>
      </div>
    </form>
  );
}

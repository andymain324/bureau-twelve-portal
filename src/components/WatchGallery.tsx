"use client";

import { useState } from "react";
import { WatchFrame } from "@/components/WatchFrame";

export type GalleryPhoto = { id: string; src: string; label: string; focus?: { x: number; y: number } | null; zoom?: number };

/** Main framed photo with framed thumbnails underneath; clicking a thumbnail shows it in the main frame. */
export function WatchGallery({ photos, title }: { photos: GalleryPhoto[]; title: string }) {
  const [selectedId, setSelectedId] = useState(photos[0]?.id);
  const selected = photos.find((p) => p.id === selectedId) ?? photos[0];

  return (
    <div className="flex flex-col gap-4 border-b hairline bg-cream-100/70 p-6 md:border-r md:border-b-0 lg:p-8">
      <WatchFrame
        key={selected?.id ?? "empty"}
        src={selected?.src}
        alt={selected?.label ? `${title}, ${selected.label}` : title}
        focus={selected?.focus}
        zoom={selected?.zoom}
        className={`mx-auto w-full ${selected ? "max-w-sm" : "max-w-[10rem] opacity-90"}`}
      />
      {photos.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {photos.map((p) => {
            const active = p.id === selected?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                aria-label={`Show ${p.label || "photo"}`}
                aria-pressed={active}
                className={`w-14 transition ${active ? "ring-1 ring-brass-500" : "opacity-70 hover:opacity-100"}`}
              >
                <WatchFrame src={p.src} alt="" focus={p.focus} zoom={p.zoom} ratio="aspect-square" matte="p-0.5" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

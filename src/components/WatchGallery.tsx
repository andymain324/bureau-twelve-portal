"use client";

import { useState } from "react";
import { WatchPlaceholder } from "@/components/WatchPlaceholder";

export type GalleryPhoto = { id: string; src: string; label: string };

/** Main photo with a row of thumbnails underneath; clicking a thumbnail shows it in the main space. */
export function WatchGallery({ photos, title }: { photos: GalleryPhoto[]; title: string }) {
  const [selectedId, setSelectedId] = useState(photos[0]?.id);
  const selected = photos.find((p) => p.id === selectedId) ?? photos[0];

  if (!selected) {
    return (
      <div className="aspect-square md:aspect-auto md:h-full md:min-h-[22rem]">
        <WatchPlaceholder label={title} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-white p-6 lg:p-8">
      <div className="flex h-72 w-full items-center justify-center md:h-[24rem]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={selected.id}
          src={selected.src}
          alt={selected.label ? `${title}, ${selected.label}` : title}
          className="max-h-full max-w-[85%] object-contain"
        />
      </div>
      {photos.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {photos.map((p) => {
            const active = p.id === selected.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                aria-label={`Show ${p.label || "photo"}`}
                aria-pressed={active}
                className={`h-16 w-16 border bg-white p-1 transition ${
                  active ? "border-brass-500" : "border-brass-300/60 opacity-70 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt="" className="h-full w-full object-contain" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

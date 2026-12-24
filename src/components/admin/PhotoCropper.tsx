"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { replacePhoto, saveCrop } from "@/app/admin/actions";
import { WatchFrame } from "@/components/WatchFrame";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { safeName } from "./FileUploader";

const MAX_MB = 20;
const ZOOM_MIN = 1;
const ZOOM_MAX = 2.5;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Andy's tool for one photo: drag inside the frame to move the crop, zoom in or out,
 *  save; or replace the photo with a better one. Shows exactly what the client will see. */
export function PhotoCropper({
  clientId,
  watchId,
  fileId,
  src,
  label,
  initial,
}: {
  clientId: string;
  watchId: string;
  fileId: string;
  src: string;
  label: string;
  initial: { x: number; y: number; zoom: number };
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number; w: number; h: number } | null>(null);
  const [x, setX] = useState(initial.x);
  const [y, setY] = useState(initial.y);
  const [zoom, setZoom] = useState(initial.zoom);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const dirty = x !== initial.x || y !== initial.y || zoom !== initial.zoom;

  function onDown(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x, y, w: r.width, h: r.height };
  }
  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    // Dragging the photo right reveals more of its left side, so the crop centre moves left.
    setX(Math.round(clamp(d.x - ((e.clientX - d.px) / d.w) * 100, 0, 100)));
    setY(Math.round(clamp(d.y - ((e.clientY - d.py) / d.h) * 100, 0, 100)));
  }
  const onUp = () => (drag.current = null);

  const step = (dz: number) => setZoom((z) => Math.round(clamp(z + dz, ZOOM_MIN, ZOOM_MAX) * 10) / 10);

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await saveCrop(clientId, fileId, x, y, zoom);
    setBusy(false);
    setMsg(r.error ?? "Saved. The client now sees this crop.");
    router.refresh();
  }

  async function onReplace(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setMsg("Please choose a photo.");
    if (file.size > MAX_MB * 1024 * 1024) return setMsg(`Photos must be under ${MAX_MB} MB.`);
    setBusy(true);
    setMsg(null);
    const path = `${clientId}/${watchId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const { error } = await createBrowserSupabase().storage.from("watch-files").upload(path, file, { contentType: file.type });
    if (error) {
      setBusy(false);
      return setMsg("Upload failed: " + error.message);
    }
    const r = await replacePhoto(clientId, fileId, path);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (r.error) return setMsg(r.error);
    setX(50);
    setY(50);
    setZoom(1);
    setMsg("Replaced.");
    router.refresh();
  }

  const btn = "border hairline px-3 py-1.5 text-[0.7rem] tracking-[0.2em] uppercase text-ink-soft transition hover:text-ink disabled:opacity-40";

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div
        className="w-44 shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDragStart={(e) => e.preventDefault()}
        title="Drag to move the crop"
      >
        <WatchFrame src={src} alt={label} focus={{ x, y }} zoom={zoom} />
      </div>
      <div className="min-w-[12rem] flex-1 space-y-4 text-sm">
        <p className="text-ink">{label}</p>
        <p className="text-xs text-ink-soft">Drag the photo to move the crop. This is exactly how the client sees it.</p>
        <div className="flex items-center gap-2">
          <span className="eyebrow mr-1">Zoom</span>
          <button type="button" onClick={() => step(-0.1)} disabled={zoom <= ZOOM_MIN} className={btn} aria-label="Zoom out">
            −
          </button>
          <span className="w-12 text-center tabular-nums text-ink">{zoom.toFixed(1)}×</span>
          <button type="button" onClick={() => step(0.1)} disabled={zoom >= ZOOM_MAX} className={btn} aria-label="Zoom in">
            +
          </button>
          <button
            type="button"
            onClick={() => {
              setX(50);
              setY(50);
              setZoom(1);
            }}
            className={`${btn} ml-2`}
          >
            Reset
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={busy || !dirty}
            className="bg-forest-900 px-5 py-2 text-[0.72rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-40"
          >
            Save crop
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={btn}>
            {busy ? "Working…" : "Replace photo"}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onReplace(e.target.files?.[0])} />
        </div>
        {msg && <p className="text-xs text-ink-soft">{msg}</p>}
      </div>
    </div>
  );
}

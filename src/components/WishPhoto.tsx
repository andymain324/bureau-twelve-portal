"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { setWishPhoto } from "@/app/(client)/wishlist/actions";
import { setWishlistPhoto } from "@/app/admin/actions";
import { preparePhoto } from "@/lib/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";

const MAX_MB = 15;
const safeName = (n: string) => n.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "photo";

/** Square photo slot for a wishlist piece. Click to add or change; the file goes straight
 *  to the client's private folder, then the wish is updated. Used by clients and by Andy. */
export function WishPhoto({
  clientId,
  itemId,
  src,
  label,
  asAdmin = false,
  size = "md",
}: {
  clientId: string;
  itemId: string;
  src?: string;
  label: string;
  asAdmin?: boolean;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const box = size === "sm" ? "h-20 w-20" : "h-32 w-32";

  async function onPick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setMsg("Please choose a photo.");
    if (file.size > MAX_MB * 1024 * 1024) return setMsg(`Photos must be under ${MAX_MB} MB.`);
    setBusy(true);
    setMsg(null);
    const body = await preparePhoto(file);
    const path = `${clientId}/${itemId}/${crypto.randomUUID()}-${safeName(body.name)}`;
    const { error } = await createBrowserSupabase().storage.from("wishlist-photos").upload(path, body, { contentType: body.type });
    if (error) {
      setBusy(false);
      return setMsg("Upload failed. Please try again.");
    }
    const r = asAdmin ? await setWishlistPhoto(clientId, itemId, path) : await setWishPhoto(itemId, path);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (r.error) return setMsg(r.error);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const r = asAdmin ? await setWishlistPhoto(clientId, itemId, null) : await setWishPhoto(itemId, null);
    setBusy(false);
    if (r.error) return setMsg(r.error);
    router.refresh();
  }

  return (
    <div className={`${box} shrink-0`}>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        title={src ? "Change photo" : "Add a photo"}
        className={`group relative block ${box} bg-cream-100 p-[6%] shadow-[inset_0_0_0_1px_rgba(169,142,112,0.25)]`}
      >
        <span className={`relative flex h-full w-full items-center justify-center overflow-hidden ${src ? "bg-cream-200" : "bg-forest-900"}`}>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={label} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <Image src="/brand/dial.png" alt="" width={240} height={134} className="h-auto w-[30%] opacity-40" />
          )}
          <span
            className={`absolute inset-x-0 bottom-0 bg-forest-950/85 py-1 text-center text-[0.7rem] tracking-[0.2em] uppercase text-brass-300 transition ${
              src ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" : ""
            }`}
          >
            {busy ? "Uploading…" : src ? "Change" : "Add photo"}
          </span>
        </span>
      </button>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
      {src && !busy && (
        <button type="button" onClick={remove} className="mt-1 text-[0.7rem] tracking-[0.2em] uppercase text-ink-soft hover:text-ink">
          Remove photo
        </button>
      )}
      {msg && <p className="mt-1 text-[0.72rem] leading-tight text-red-800">{msg}</p>}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { recordOwnWatchFile } from "@/app/(client)/actions";
import { recordWatchFile } from "@/app/admin/actions";
import { preparePhoto } from "@/lib/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { adminInput } from "./ui";

const MAX_MB = 20;
export const safeName = (n: string) => n.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";

export const PHOTO_GUIDANCE = "Natural light, plain surface, straight on. We'll take care of the rest.";

/** Uploads a photo or document straight into the client's private folder, then records it.
 *  Used by Andy (admin) and by clients on their own watches (asClient). */
export function FileUploader({ clientId, watchId, asClient = false }: { clientId: string; watchId: string; asClient?: boolean }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<"photo" | "document">("photo");
  const [label, setLabel] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file) return setMsg(kind === "photo" ? "Choose a photo first." : "Choose a file first.");
    if (kind === "photo" && !file.type.startsWith("image/")) return setMsg("Please choose a photo.");
    if (file.size > MAX_MB * 1024 * 1024) return setMsg(`Files must be under ${MAX_MB} MB.`);
    setBusy(true);
    setMsg(null);
    const body = kind === "photo" ? await preparePhoto(file) : file;
    const path = `${clientId}/${watchId}/${crypto.randomUUID()}-${safeName(body.name)}`;
    const supabase = createBrowserSupabase();
    const { error } = await supabase.storage.from("watch-files").upload(path, body, { contentType: body.type });
    if (error) {
      setBusy(false);
      return setMsg(asClient ? "Upload failed. Please try again." : "Upload failed: " + error.message);
    }
    const r = asClient
      ? await recordOwnWatchFile(watchId, kind, label || (kind === "photo" ? "Photo" : file.name), path)
      : await recordWatchFile(clientId, watchId, kind, label || (kind === "photo" ? "Photo" : file.name), path);
    setBusy(false);
    if (r.error) return setMsg(r.error);
    setLabel("");
    setFileName(null);
    if (fileRef.current) fileRef.current.value = "";
    setMsg(kind === "photo" ? "Photo added." : "Document added.");
    router.refresh();
  }

  const choice = (k: "photo" | "document", text: string) => (
    <button
      type="button"
      onClick={() => {
        setKind(k);
        setMsg(null);
      }}
      aria-pressed={kind === k}
      className={`px-4 py-2 text-[0.72rem] tracking-[0.18em] uppercase transition ${
        kind === k ? "bg-forest-900 text-brass-300" : "text-ink-soft hover:text-ink"
      }`}
    >
      {text}
    </button>
  );

  return (
    <div className="space-y-5">
      <div className="inline-flex border hairline" role="group" aria-label="What are you adding?">
        {choice("photo", "Photo")}
        {choice("document", "Document")}
      </div>

      {kind === "photo" && <p className="font-serif text-sm italic text-ink-soft">{PHOTO_GUIDANCE}</p>}

      <div className="grid items-end gap-5 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <span className="eyebrow block">{kind === "photo" ? "Photo" : "File"}</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-1 flex w-full items-baseline gap-3 border-b hairline py-1.5 text-left text-sm hover:border-brass-500"
          >
            <span className="shrink-0 text-[0.72rem] tracking-[0.18em] uppercase text-brass-600">Choose</span>
            <span className={`min-w-0 break-all ${fileName ? "text-ink" : "text-ink-soft"}`}>
              {fileName ?? (kind === "photo" ? "No photo chosen" : "Photo or PDF")}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={kind === "photo" ? "image/*" : "image/*,application/pdf"}
            className="hidden"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
          />
        </div>
        <label className="block">
          <span className="eyebrow">Label (optional)</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={kind === "photo" ? "Dial, front" : "Warranty card"}
            autoComplete="off"
            className={adminInput}
          />
        </label>
        <button
          type="button"
          onClick={upload}
          disabled={busy}
          className="bg-forest-900 px-6 py-2.5 text-[0.72rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50"
        >
          {busy ? "Uploading…" : "Add"}
        </button>
      </div>
      {msg && <p className="text-xs text-ink-soft">{msg}</p>}
    </div>
  );
}

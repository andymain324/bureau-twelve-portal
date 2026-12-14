"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { recordOwnWatchFile } from "@/app/(client)/actions";
import { recordWatchFile } from "@/app/admin/actions";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { adminInput } from "./ui";

const MAX_MB = 20;
export const safeName = (n: string) => n.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";

/** Uploads a photo or document straight into the client's private folder, then records it.
 *  Used by Andy (admin) and by clients on their own watches (asClient). */
export function FileUploader({ clientId, watchId, asClient = false }: { clientId: string; watchId: string; asClient?: boolean }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<"photo" | "document">("photo");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file) return setMsg("Choose a file first.");
    if (file.size > MAX_MB * 1024 * 1024) return setMsg(`Files must be under ${MAX_MB} MB.`);
    setBusy(true);
    setMsg(null);
    const path = `${clientId}/${watchId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const supabase = createBrowserSupabase();
    const { error } = await supabase.storage.from("watch-files").upload(path, file, { contentType: file.type });
    if (error) {
      setBusy(false);
      return setMsg(asClient ? "Upload failed. Please try again." : "Upload failed: " + error.message);
    }
    const r = asClient
      ? await recordOwnWatchFile(watchId, kind, label || file.name, path)
      : await recordWatchFile(clientId, watchId, kind, label || file.name, path);
    setBusy(false);
    if (r.error) return setMsg(r.error);
    setLabel("");
    if (fileRef.current) fileRef.current.value = "";
    setMsg("Uploaded.");
    router.refresh();
  }

  return (
    <div className="grid items-end gap-4 sm:grid-cols-[8rem_1fr_1fr_auto]">
      <label className="block">
        <span className="eyebrow">Type</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as "photo" | "document")} className={adminInput}>
          <option value="photo">Photo</option>
          <option value="document">Document</option>
        </select>
      </label>
      <label className="block">
        <span className="eyebrow">Label</span>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === "photo" ? "Dial, front" : "Warranty card"} className={adminInput} />
      </label>
      <label className="block">
        <span className="eyebrow">File</span>
        <input ref={fileRef} type="file" accept={kind === "photo" ? "image/*" : "image/*,application/pdf"} className="mt-1 block w-full text-xs" />
      </label>
      <button
        type="button"
        onClick={upload}
        disabled={busy}
        className="bg-forest-900 px-5 py-2.5 text-[0.65rem] tracking-[0.22em] uppercase text-brass-300 disabled:opacity-50"
      >
        {busy ? "Uploading…" : "Upload"}
      </button>
      {msg && <p className="text-xs text-ink-soft sm:col-span-4">{msg}</p>}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { addRecommendation } from "@/app/admin/actions";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { safeName } from "./FileUploader";
import { adminInput, Field, SaveButton, TextArea } from "./ui";

export function RecommendationForm({ clientId, firstName, canEmail }: { clientId: string; firstName: string; canEmail: boolean }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(fd: FormData) {
    setBusy(true);
    setMsg(null);
    let photoPath: string | null = null;
    const photo = fd.get("photo");
    if (photo instanceof File && photo.size > 0) {
      if (photo.size > 20 * 1024 * 1024) {
        setBusy(false);
        return setMsg("Photos must be under 20 MB.");
      }
      photoPath = `${clientId}/${crypto.randomUUID()}-${safeName(photo.name)}`;
      const { error } = await createBrowserSupabase().storage.from("recommendation-photos").upload(photoPath, photo, { contentType: photo.type });
      if (error) {
        setBusy(false);
        return setMsg("Photo upload failed: " + error.message);
      }
    }
    fd.delete("photo");
    const r = await addRecommendation(clientId, photoPath, fd);
    setBusy(false);
    if (r.error) return setMsg(r.error);
    formRef.current?.reset();
    setMsg(`Sent to ${firstName || "the client"}'s Selected For Me${r.emailed ? ", and emailed them" : ""}.`);
    router.refresh();
  }

  return (
    <form ref={formRef} action={submit} className="grid gap-5 sm:grid-cols-2">
      <Field label="Watch description *" name="description" required placeholder="Rolex Explorer II 226570, polar dial, 2022 full set" className="sm:col-span-2" />
      <Field label="Price (USD)" name="price" placeholder="11,400" />
      <label className="block">
        <span className="eyebrow">Photo</span>
        <input name="photo" type="file" accept="image/*" className={`${adminInput} text-xs`} />
      </label>
      <TextArea label={`Why this fits you${firstName ? `, ${firstName}` : ""} *`} name="why_note" rows={4} required className="sm:col-span-2" />
      {canEmail && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="notify" defaultChecked />
          Email {firstName || "the client"} a short note that something new is waiting (no details in the email)
        </label>
      )}
      <div className="flex items-center gap-4 sm:col-span-2">
        <SaveButton>{busy ? "Sending…" : "Send recommendation"}</SaveButton>
        {msg && <span className="text-xs text-ink-soft">{msg}</span>}
      </div>
    </form>
  );
}

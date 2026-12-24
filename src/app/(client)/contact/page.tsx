import { ContactForm } from "@/components/ContactForm";
import { requireClient } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { currentGrail } from "@/lib/grail";
import { createClient } from "@/lib/supabase/server";
import { CONTACT_STATUS_LABEL, CONTACT_TYPE_LABEL, type ContactRequest, type Grail, type Watch } from "@/lib/types";

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const profile = await requireClient();
  const supabase = await createClient();
  const [{ data: watchRows }, { data: reqRows }, { data: grailRows }] = await Promise.all([
    supabase.from("watches").select("id, brand, model, reference").eq("client_id", profile.id).order("created_at"),
    supabase.from("contact_requests").select("*").eq("client_id", profile.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("grails").select("*").eq("client_id", profile.id),
  ]);
  const watches = (watchRows ?? []) as Pick<Watch, "id" | "brand" | "model" | "reference">[];
  const requests = (reqRows ?? []) as ContactRequest[];
  // From the Grail: the note opens ready to write.
  const grail = (await searchParams).about === "grail" ? currentGrail((grailRows ?? []) as Grail[]) : null;
  const watchName = new Map(watches.map((w) => [w.id, `${w.brand} ${w.model}`]));

  return (
    <div>
      <section className="mb-14 max-w-2xl">
        <div className="eyebrow">Your concierge</div>
        <h1 className="mt-2 text-[2.6rem] leading-tight text-ink">How may we help?</h1>
        <p className="mt-4 font-serif text-xl italic text-ink-soft">
          Choose below and leave a note. It stays private, and you&rsquo;ll have a personal reply.
        </p>
      </section>

      <ContactForm
        opening={grail ? `About my Grail, the ${grail.brand} ${grail.model}: ` : undefined}
        watches={watches.map((w) => ({ id: w.id, label: `${w.brand} ${w.model}${w.reference ? ` (${w.reference})` : ""}` }))}
      />

      {requests.length > 0 && (
        <section className="mt-20">
          <h2 className="eyebrow mb-2 border-b hairline pb-3">Your recent notes</h2>
          <ul className="divide-y divide-brass-500/25">
            {requests.map((r) => (
              <li key={r.id} className="grid gap-2 py-5 sm:grid-cols-[12rem_1fr_9rem] sm:gap-6">
                <div>
                  <div className="text-sm text-ink">{CONTACT_TYPE_LABEL[r.type]}</div>
                  <div className="text-xs text-ink-soft">{formatDate(r.created_at)}</div>
                </div>
                <div className="text-sm text-ink">
                  {r.watch_id && watchName.get(r.watch_id) && (
                    <span className="eyebrow mr-2">{watchName.get(r.watch_id)}</span>
                  )}
                  <p className="mt-1 line-clamp-3 whitespace-pre-line">{r.message}</p>
                </div>
                <div className={`text-xs sm:text-right ${r.status === "closed" ? "text-ink-soft" : "text-brass-600"}`}>
                  {CONTACT_STATUS_LABEL[r.status]}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

import Link from "next/link";
import { RequestStatusForm } from "@/components/admin/RequestStatusForm";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CONTACT_TYPE_LABEL, type ContactRequest } from "@/lib/types";

type Row = ContactRequest & { profiles: { full_name: string } | null; watches: { brand: string; model: string } | null };

function RequestList({ items }: { items: Row[] }) {
  return (
    <ul className="divide-y divide-brass-500/20 border hairline bg-cream-50">
      {items.map((r) => (
        <li key={r.id} className="grid gap-3 px-6 py-5 md:grid-cols-[14rem_1fr_auto] md:gap-8">
          <div>
            <Link href={`/admin/clients/${r.client_id}`} className="font-serif text-lg text-forest-900 hover:text-brass-600">
              {r.profiles?.full_name ?? "Client"}
            </Link>
            <div className="text-xs text-ink-soft">
              {CONTACT_TYPE_LABEL[r.type]} · {formatDate(r.created_at)}
            </div>
          </div>
          <div className="text-sm">
            {r.watches && <div className="eyebrow">{r.watches.brand} {r.watches.model}</div>}
            <p className="mt-1 whitespace-pre-line">{r.message}</p>
          </div>
          <RequestStatusForm clientId={r.client_id} id={r.id} status={r.status} />
        </li>
      ))}
    </ul>
  );
}

export default async function AdminRequestsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("contact_requests")
    .select("*, profiles(full_name), watches(brand, model)")
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as Row[];
  const open = rows.filter((r) => r.status !== "closed");
  const closed = rows.filter((r) => r.status === "closed");


  return (
    <div>
      <div className="eyebrow">Requests</div>
      <h1 className="mt-2 mb-10 text-5xl text-forest-900">What clients have asked.</h1>
      {open.length === 0 ? <p className="font-serif text-lg italic text-ink-soft">Nothing open. All caught up.</p> : <RequestList items={open} />}
      {closed.length > 0 && (
        <details className="mt-12">
          <summary className="eyebrow cursor-pointer">Closed ({closed.length})</summary>
          <div className="mt-4">
            <RequestList items={closed} />
          </div>
        </details>
      )}
    </div>
  );
}

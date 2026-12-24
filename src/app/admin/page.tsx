import Link from "next/link";
import { AddClientForm } from "@/components/admin/AddClientForm";
import { estimatedTotal } from "@/lib/collection";
import { formatDate, formatLastSeen, formatMoney, invitationLine } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { TIER_LABEL, twelveNumber, type Invitation, type Profile, type WatchWithDetails } from "@/lib/types";

/** Signed in before but not for 60+ days: worth a call. */
const quiet = (ts: string | null | undefined) => !!ts && Date.now() - new Date(ts).getTime() > 60 * 86_400_000;

export default async function AdminClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const deleted = (await searchParams).deleted;
  const supabase = await createClient();
  const [{ data: clientRows }, { data: watchRows }, { data: reqRows }, { data: recRows }, { data: taskRows }, { data: inviteRows }] = await Promise.all([
    supabase.from("profiles").select("*").eq("role", "client").order("full_name"),
    supabase.from("watches").select("id, client_id, market_estimates(id, retail_estimate, retail_low, retail_high, by_andy, created_at)"),
    supabase.from("contact_requests").select("client_id, status").neq("status", "closed"),
    supabase.from("recommendations").select("client_id, response"),
    supabase.from("admin_tasks").select("due_on").is("done_at", null),
    supabase.from("invitations").select("client_id, sent_at, expires_at, accepted_at, by_client").order("sent_at", { ascending: false }),
  ]);
  const invites = (inviteRows ?? []) as Invitation[];
  const openTasks = taskRows ?? [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const dueNow = openTasks.filter((t) => t.due_on && t.due_on <= todayIso).length;
  const everyone = (clientRows ?? []) as Profile[];
  const clients = everyone.filter((c) => !c.archived_at);
  const archived = everyone.filter((c) => c.archived_at);
  const watches = (watchRows ?? []) as unknown as (Pick<WatchWithDetails, "id" | "client_id" | "market_estimates">)[];
  const openReqs = reqRows ?? [];
  const recs = recRows ?? [];

  const rows = clients.map((c) => {
    const mine = watches.filter((w) => w.client_id === c.id);
    const value = estimatedTotal(mine);
    return {
      c,
      count: mine.length,
      total: value.total,
      toValue: value.of - value.counted,
      open: openReqs.filter((r) => r.client_id === c.id).length,
      interested: recs.filter((r) => r.client_id === c.id && r.response === "interested").length,
    };
  });
  const grand = rows.reduce((s, r) => s + r.total, 0);
  const toValue = rows.reduce((s, r) => s + r.toValue, 0);
  const twelve = clients.filter((c) => c.tier === "the_twelve").length;

  return (
    <div>
      <section className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow">Clients</div>
          <h1 className="mt-2 text-[2.6rem] text-ink">The book.</h1>
        </div>
        <div className="flex flex-wrap gap-x-12 gap-y-6 sm:text-right">
          <div>
            <div className="eyebrow">Clients</div>
            <div className="mt-1 font-serif text-3xl text-ink">{clients.length}</div>
          </div>
          <div>
            <div className="eyebrow">The Twelve</div>
            <div className="mt-1 font-serif text-3xl text-ink">{twelve} <span className="text-lg text-ink-soft">of 12</span></div>
          </div>
          <Link href="/admin/tasks" className="group">
            <div className="eyebrow group-hover:text-ink">Your tasks</div>
            <div className="mt-1 font-serif text-3xl text-ink">
              {openTasks.length}
              {dueNow > 0 && <span className="text-lg text-brass-600"> · {dueNow} due</span>}
            </div>
          </Link>
          <Link href="/admin/values" className="group">
            <div className="eyebrow group-hover:text-ink">To value</div>
            <div className={`mt-1 font-serif text-3xl ${toValue > 0 ? "text-brass-600" : "text-ink"}`}>{toValue}</div>
          </Link>
          <div>
            <div className="eyebrow">Collections under care</div>
            <div className="mt-1 font-serif text-3xl tabular-nums text-ink">{formatMoney(grand)}</div>
          </div>
        </div>
      </section>

      {deleted && (
        <p className="mb-8 border-l-2 border-brass-400 bg-cream-50 px-5 py-3 text-sm text-ink">The client and all of their records have been deleted.</p>
      )}

      <div className="mb-10">
        <AddClientForm taken={everyone.filter((c) => c.tier === "the_twelve" && c.member_number != null).map((c) => c.member_number as number)} />
      </div>

      {clients.length === 0 ? (
        <p className="border hairline bg-cream-50 p-10 font-serif text-lg italic text-ink-soft">
          No clients yet. Use “Add client” above to send your first invitation.
        </p>
      ) : (
        <div className="overflow-x-auto border hairline bg-cream-50">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b hairline">
                {["Client", "Client tier", "Pieces", "Est. value", "Open requests", "Interested in", "Last seen"].map((h) => (
                  <th key={h} className="eyebrow px-6 py-4 font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brass-500/20">
              {rows.map(({ c, count, total, toValue: waiting, open, interested }) => (
                <tr key={c.id} className="transition hover:bg-cream-100">
                  <td className="px-6 py-5">
                    <Link href={`/admin/clients/${c.id}`} className="font-serif text-xl text-ink hover:text-brass-600">
                      {c.full_name || c.email}
                    </Link>
                    <div className="text-xs text-ink-soft">{c.email}</div>
                  </td>
                  <td className="px-6 py-5">
                    {TIER_LABEL[c.tier]}
                    {c.tier === "the_twelve" && c.member_number != null && <span className="text-ink-soft"> · {twelveNumber(c.member_number)}</span>}
                    {c.member_since && <div className="text-xs text-ink-soft">since {formatDate(c.member_since)}</div>}
                  </td>
                  <td className="px-6 py-5 tabular-nums">{count}</td>
                  <td className="px-6 py-5 tabular-nums">
                    {count > waiting && formatMoney(total)}
                    {waiting > 0 && (
                      <Link href="/admin/values" className="block text-xs text-brass-600 hover:text-ink">{waiting} to value</Link>
                    )}
                    {count === 0 && <span className="text-ink-soft">No watches yet</span>}
                  </td>
                  <td className="px-6 py-5">{open > 0 ? <span className="text-brass-600">{open} open</span> : <span className="text-ink-soft">—</span>}</td>
                  <td className="px-6 py-5">{interested > 0 ? <span className="text-brass-600">{interested} piece{interested > 1 ? "s" : ""}</span> : <span className="text-ink-soft">—</span>}</td>
                  <td className={`px-6 py-5 ${quiet(c.last_seen_at) ? "text-brass-600" : "text-ink-soft"}`} title={quiet(c.last_seen_at) ? "Not seen in over 60 days" : undefined}>
                    {invitationLine(c.last_seen_at, invites.find((i) => i.client_id === c.id)) ?? formatLastSeen(c.last_seen_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {archived.length > 0 && (
        <section className="mt-12">
          <div className="eyebrow mb-4">Archived clients · {archived.length}</div>
          <ul className="divide-y divide-brass-500/20 border hairline bg-cream-50">
            {archived.map((c) => (
              <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-3 px-6 py-4">
                <Link href={`/admin/clients/${c.id}`} className="font-serif text-lg text-ink-soft hover:text-brass-600">
                  {c.full_name || c.email}
                </Link>
                <span className="text-xs text-ink-soft">Archived {formatDate(c.archived_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

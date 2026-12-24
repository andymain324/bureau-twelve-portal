import { removeMilestone } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { Panel } from "@/components/admin/ui";
import { collectionDistinctions } from "@/lib/distinctions";
import { formatDate } from "@/lib/format";
import { PIECE_STEPS, stepMoney } from "@/lib/milestones";
import type { Milestone, Watch } from "@/lib/types";

/** What the client sees on "Your record". Milestones record themselves; Andy can only clear one that no longer holds. */
export function RecordPanel({ clientId, watches, milestones, total }: { clientId: string; watches: Watch[]; milestones: Milestone[]; total: number }) {
  const held = collectionDistinctions(watches).filter((d) => d.watches.length > 0);
  return (
    <Panel title="Their record" aside={<span className="text-xs text-ink-soft">{held.length} of 12 distinctions</span>}>
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <h3 className="eyebrow mb-3">Milestones</h3>
          {milestones.length === 0 ? (
            <p className="text-sm text-ink-soft">None yet. They appear by themselves as watches and values are added.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {milestones.map((m) => {
                const at = Number(m.threshold);
                const holds = m.kind === "pieces" ? watches.length >= at : total >= at;
                return (
                  <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="text-ink">{m.kind === "pieces" ? PIECE_STEPS.find((s) => s.at === at)?.name ?? `${at} pieces` : stepMoney(at)}</span>
                    <span className="flex items-baseline gap-4 text-xs text-ink-soft">
                      {formatDate(m.reached_at)}
                      {!m.seen_at && ", not seen yet"}
                      {!holds && <ConfirmDelete action={removeMilestone.bind(null, clientId, m.id)} label="Remove" question="Remove this milestone?" />}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-xs text-ink-soft">A milestone the client has seen stays, even if the value drops. You can remove one here once it no longer holds.</p>
        </div>
        <div>
          <h3 className="eyebrow mb-3">Distinctions</h3>
          {held.length === 0 ? (
            <p className="text-sm text-ink-soft">None yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {held.map((d) => (
                <li key={d.key} className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="text-ink">{d.name}</span>
                  <span className="text-xs text-ink-soft">{d.watches.map((w) => w.model).join(", ")}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-ink-soft">Read from each watch&rsquo;s model and details. To correct one, use Edit details on the watch.</p>
        </div>
      </div>
    </Panel>
  );
}

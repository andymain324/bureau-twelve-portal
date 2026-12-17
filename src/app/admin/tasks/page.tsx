import { TaskList, type TaskClient } from "@/components/admin/TaskList";
import { createClient } from "@/lib/supabase/server";
import type { AdminTask, TaskBucket } from "@/lib/types";

const BUCKETS: { bucket: TaskBucket; title: string; blurb: string; add: string }[] = [
  { bucket: "client", title: "Client tasks", blurb: "Sourcing, deals, follow-ups.", add: "+ Add a client task" },
  { bucket: "general", title: "General tasks", blurb: "Running the business.", add: "+ Add a general task" },
];

export default async function AdminTasksPage() {
  const supabase = await createClient();
  const [{ data: taskRows }, { data: clientRows }] = await Promise.all([
    supabase.from("admin_tasks").select("*").order("created_at").limit(1000),
    supabase.from("profiles").select("id, full_name, archived_at").eq("role", "client").order("full_name"),
  ]);
  const tasks = (taskRows ?? []) as AdminTask[];
  // Archived clients stay listed (last) so older tasks about them keep their name.
  const clients: TaskClient[] = ((clientRows ?? []) as (TaskClient & { archived_at: string | null })[])
    .sort((a, b) => Number(!!a.archived_at) - Number(!!b.archived_at))
    .map((c) => ({ id: c.id, full_name: c.archived_at ? `${c.full_name} (archived)` : c.full_name }));
  const openCount = (b?: TaskBucket) => tasks.filter((t) => !t.done_at && (!b || t.bucket === b)).length;
  const open = openCount();

  return (
    <div>
      <div className="eyebrow">Tasks · only you see these</div>
      <h1 className="mt-2 text-[2.6rem] text-ink">Your list.</h1>
      <p className="mt-2 mb-10 text-sm text-ink-soft">
        {open === 0 ? "All clear." : `${open} open ${open === 1 ? "task" : "tasks"}.`} Link a client task to a client and it also shows on their page.
      </p>
      <div className="grid items-start gap-10 xl:grid-cols-2">
        {BUCKETS.map((b) => {
          const n = openCount(b.bucket);
          return (
            <section key={b.bucket} className="border hairline bg-cream-50">
              <header className="flex items-baseline justify-between gap-4 border-b hairline px-6 py-4 lg:px-8">
                <div>
                  <h2 className="text-2xl text-ink">{b.title}</h2>
                  <p className="mt-0.5 text-xs text-ink-soft">{b.blurb}</p>
                </div>
                <span className="shrink-0 text-xs text-ink-soft">{n === 0 ? "All clear" : `${n} open`}</span>
              </header>
              <div className="p-6 lg:p-8">
                <TaskList
                  bucket={b.bucket}
                  tasks={tasks.filter((t) => t.bucket === b.bucket)}
                  clients={clients}
                  addLabel={b.add}
                  openAdd={n === 0}
                />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

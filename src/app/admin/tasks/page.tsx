import { TaskList, type TaskClient } from "@/components/admin/TaskList";
import { createClient } from "@/lib/supabase/server";
import type { AdminTask } from "@/lib/types";

export default async function AdminTasksPage() {
  const supabase = await createClient();
  const [{ data: taskRows }, { data: clientRows }] = await Promise.all([
    supabase.from("admin_tasks").select("*").order("created_at").limit(500),
    supabase.from("profiles").select("id, full_name, archived_at").eq("role", "client").order("full_name"),
  ]);
  const tasks = (taskRows ?? []) as AdminTask[];
  // Archived clients stay listed (last) so older tasks about them keep their name.
  const clients: TaskClient[] = ((clientRows ?? []) as (TaskClient & { archived_at: string | null })[])
    .sort((a, b) => Number(!!a.archived_at) - Number(!!b.archived_at))
    .map((c) => ({ id: c.id, full_name: c.archived_at ? `${c.full_name} (archived)` : c.full_name }));
  const open = tasks.filter((t) => !t.done_at).length;

  return (
    <div className="max-w-4xl">
      <div className="eyebrow">Tasks · only you see these</div>
      <h1 className="mt-2 text-[2.6rem] text-ink">Your list.</h1>
      <p className="mt-2 mb-10 text-sm text-ink-soft">
        {open === 0 ? "All clear." : `${open} open ${open === 1 ? "task" : "tasks"}.`} Link a task to a client and it also shows on their page.
      </p>
      <section className="border hairline bg-cream-50 p-6 lg:p-8">
        <TaskList tasks={tasks} clients={clients} openAdd={open === 0} />
      </section>
    </div>
  );
}

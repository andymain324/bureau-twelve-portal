import Link from "next/link";
import { addTask, deleteTask, setTaskDone, updateTask } from "@/app/admin/tasks/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { adminInput, Disclosure, Field, SaveButton, TextArea } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";
import type { AdminTask } from "@/lib/types";

export type TaskClient = { id: string; full_name: string };

const todayIso = () => new Date().toISOString().slice(0, 10);

/** Open tasks first by due date (undated last), then by when they were added. */
export function sortTasks(tasks: AdminTask[]) {
  return [...tasks].sort(
    (a, b) => (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") || a.created_at.localeCompare(b.created_at),
  );
}

function dueLabel(due: string | null, done: boolean) {
  if (!due) return null;
  const today = todayIso();
  if (!done && due < today) return { text: `Overdue · was due ${formatDate(due)}`, tone: "text-red-900" };
  if (!done && due === today) return { text: "Due today", tone: "text-brass-600" };
  return { text: `Due ${formatDate(due)}`, tone: "text-ink-soft" };
}

function ClientSelect({ clients, value }: { clients: TaskClient[]; value?: string | null }) {
  return (
    <label className="block">
      <span className="eyebrow">Client (optional)</span>
      <select name="client_id" defaultValue={value ?? ""} className={adminInput}>
        <option value="">Not about a client</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.full_name || "Unnamed client"}
          </option>
        ))}
      </select>
    </label>
  );
}

function TaskFields({ task, clients, fixedClientId }: { task?: AdminTask; clients: TaskClient[]; fixedClientId?: string }) {
  return (
    <div className="grid gap-5 sm:grid-cols-[1fr_11rem_14rem]">
      <Field label="Task *" name="title" defaultValue={task?.title} required placeholder="e.g. Call about the service quote" />
      <Field label="Due (optional)" name="due_on" type="date" defaultValue={task?.due_on} />
      {fixedClientId ? (
        <input type="hidden" name="client_id" value={fixedClientId} />
      ) : (
        <ClientSelect clients={clients} value={task?.client_id} />
      )}
      <TextArea label="Notes (optional)" name="notes" defaultValue={task?.notes} rows={2} className="sm:col-span-3" />
    </div>
  );
}

function TaskRow({ t, clients, fixedClientId }: { t: AdminTask; clients: TaskClient[]; fixedClientId?: string }) {
  const done = !!t.done_at;
  const due = dueLabel(t.due_on, done);
  const client = !fixedClientId && t.client_id ? clients.find((c) => c.id === t.client_id) : null;
  return (
    <li className="flex gap-4 py-5">
      <form action={setTaskDone.bind(null, t.id, t.client_id, !done)} className="pt-1">
        <button
          title={done ? "Mark as not done" : "Mark as done"}
          aria-label={done ? `Mark "${t.title}" as not done` : `Mark "${t.title}" as done`}
          className={`flex h-5 w-5 items-center justify-center border text-[0.7rem] leading-none transition ${
            done ? "border-forest-900 bg-forest-900 text-brass-300" : "border-brass-500/60 text-transparent hover:border-forest-900 hover:text-brass-500"
          }`}
        >
          ✓
        </button>
      </form>
      <div className="min-w-0 flex-1">
        <div className={`font-serif text-lg ${done ? "text-ink-soft line-through decoration-brass-500/50" : "text-ink"}`}>{t.title}</div>
        <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {due && <span className={due.tone}>{due.text}</span>}
          {client && (
            <Link href={`/admin/clients/${client.id}`} className="text-brass-600 hover:text-ink">
              {client.full_name}
            </Link>
          )}
          {done && <span className="text-ink-soft">Done {formatDate(t.done_at)}</span>}
        </div>
        {t.notes && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{t.notes}</p>}
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <Disclosure summary="Edit">
            <form action={updateTask.bind(null, t.id)} className="space-y-4">
              <TaskFields task={t} clients={clients} fixedClientId={fixedClientId ? t.client_id ?? undefined : undefined} />
              <SaveButton />
            </form>
          </Disclosure>
          <ConfirmDelete action={deleteTask.bind(null, t.id, t.client_id)} label="Delete" question="Delete this task?" />
        </div>
      </div>
    </li>
  );
}

/** Add form + open tasks + a folded "Done" list. On a client's page, pass fixedClientId. */
export function TaskList({
  tasks,
  clients,
  fixedClientId,
  emptyText = "Nothing on your list. Add a task above.",
  addLabel = "+ Add a task",
  openAdd = false,
}: {
  tasks: AdminTask[];
  clients: TaskClient[];
  fixedClientId?: string;
  emptyText?: string;
  addLabel?: string;
  openAdd?: boolean;
}) {
  const open = sortTasks(tasks.filter((t) => !t.done_at));
  const done = tasks.filter((t) => t.done_at).sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
  return (
    <div>
      <Disclosure summary={addLabel} open={openAdd}>
        <form action={addTask} className="space-y-4">
          <TaskFields clients={clients} fixedClientId={fixedClientId} />
          <SaveButton>Add task</SaveButton>
        </form>
      </Disclosure>
      {open.length === 0 ? (
        <p className="mt-6 font-serif text-lg italic text-ink-soft">{emptyText}</p>
      ) : (
        <ul className="mt-4 divide-y divide-brass-500/20">
          {open.map((t) => (
            <TaskRow key={t.id} t={t} clients={clients} fixedClientId={fixedClientId} />
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <details className="mt-8">
          <summary className="eyebrow cursor-pointer">Done ({done.length})</summary>
          <ul className="mt-2 divide-y divide-brass-500/20">
            {done.map((t) => (
              <TaskRow key={t.id} t={t} clients={clients} fixedClientId={fixedClientId} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

import Link from "next/link";
import { addTask, deleteTask, setTaskDone, setTaskPriority, updateTask } from "@/app/admin/tasks/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { adminInput, Disclosure, Field, SaveButton, TextArea } from "@/components/admin/ui";
import { formatDate } from "@/lib/format";
import type { AdminTask, TaskBucket } from "@/lib/types";

export type TaskClient = { id: string; full_name: string };

const PRIORITIES = [
  { value: 1, label: "High" },
  { value: 2, label: "Medium" },
  { value: 3, label: "Low" },
] as const;

const todayIso = () => new Date().toISOString().slice(0, 10);

/** Open tasks: high priority first, then by due date (undated last), then by when they were added. */
export function sortTasks(tasks: AdminTask[]) {
  return [...tasks].sort(
    (a, b) =>
      a.priority - b.priority ||
      (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999") ||
      a.created_at.localeCompare(b.created_at),
  );
}

function dueLabel(due: string | null, done: boolean) {
  if (!due) return null;
  const today = todayIso();
  if (!done && due < today) return { text: `Overdue · was due ${formatDate(due)}`, tone: "text-red-900" };
  if (!done && due === today) return { text: "Due today", tone: "text-brass-600" };
  return { text: `Due ${formatDate(due)}`, tone: "text-ink-soft" };
}

/** Custom segmented radio (no default browser control). */
function Segmented({
  label,
  name,
  value,
  options,
}: {
  label: string;
  name: string;
  value: string | number;
  options: readonly { value: string | number; label: string }[];
}) {
  return (
    <fieldset>
      <legend className="eyebrow">{label}</legend>
      <div className="mt-2 inline-flex border hairline">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input type="radio" name={name} value={o.value} defaultChecked={o.value === value} className="peer sr-only" />
            <span className="block px-3.5 py-1.5 text-[0.6rem] tracking-[0.2em] uppercase text-ink-soft transition hover:text-ink peer-checked:bg-forest-900 peer-checked:text-brass-300 peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-brass-500">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ClientSelect({ clients, value }: { clients: TaskClient[]; value?: string | null }) {
  return (
    <label className="block">
      <span className="eyebrow">Client (optional)</span>
      <select name="client_id" defaultValue={value ?? ""} className={adminInput}>
        <option value="">No particular client</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.full_name || "Unnamed client"}
          </option>
        ))}
      </select>
    </label>
  );
}

function TaskFields({
  task,
  bucket,
  clients,
  fixedClientId,
  editing = false,
}: {
  task?: AdminTask;
  bucket: TaskBucket;
  clients: TaskClient[];
  fixedClientId?: string;
  editing?: boolean;
}) {
  const showClient = !fixedClientId && (editing || bucket === "client");
  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field className="sm:col-span-2" label="Task *" name="title" defaultValue={task?.title} required placeholder={bucket === "client" ? "e.g. Source a 5711 for Marcus" : "e.g. Renew stock insurance"} />
        <Field label="Due (optional)" name="due_on" type="date" defaultValue={task?.due_on} />
        {showClient && <ClientSelect clients={clients} value={task?.client_id} />}
      </div>
      {fixedClientId && <input type="hidden" name="client_id" value={fixedClientId} />}
      <div className="flex flex-wrap gap-8">
        <Segmented label="Priority" name="priority" value={task?.priority ?? 2} options={PRIORITIES} />
        {editing ? (
          <Segmented
            label="List"
            name="bucket"
            value={task?.bucket ?? bucket}
            options={[
              { value: "client", label: "Client tasks" },
              { value: "general", label: "General tasks" },
            ]}
          />
        ) : (
          <input type="hidden" name="bucket" value={bucket} />
        )}
      </div>
      <TextArea label="Notes (optional)" name="notes" defaultValue={task?.notes} rows={2} />
    </div>
  );
}

/** One-click priority change on a task row. */
function PriorityToggle({ t }: { t: AdminTask }) {
  return (
    <div className="inline-flex shrink-0 border hairline" role="group" aria-label="Priority">
      {PRIORITIES.map((p) => {
        const on = t.priority === p.value;
        return (
          <form key={p.value} action={setTaskPriority.bind(null, t.id, t.client_id, p.value)}>
            <button
              disabled={on}
              title={on ? `${p.label} priority` : `Make ${p.label.toLowerCase()} priority`}
              className={`block px-2.5 py-1 text-[0.55rem] tracking-[0.2em] uppercase transition ${
                on ? (p.value === 1 ? "bg-forest-900 text-brass-300" : "bg-cream-200/70 text-ink") : "text-ink-soft/60 hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          </form>
        );
      })}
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
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          {!done && <PriorityToggle t={t} />}
          {due && <span className={due.tone}>{due.text}</span>}
          {client && (
            <Link href={`/admin/clients/${client.id}`} className="text-brass-600 hover:text-ink">
              {client.full_name}
            </Link>
          )}
          {t.request_id && (
            <Link href="/admin/requests" className="text-ink-soft hover:text-ink">
              From a client request
            </Link>
          )}
          {fixedClientId && t.bucket === "general" && <span className="text-ink-soft">General task</span>}
          {done && <span className="text-ink-soft">Done {formatDate(t.done_at)}</span>}
        </div>
        {t.notes && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{t.notes}</p>}
        <div className="mt-3 flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
          <Disclosure summary="Edit">
            <form action={updateTask.bind(null, t.id)} className="space-y-4">
              <TaskFields task={t} bucket={t.bucket} clients={clients} fixedClientId={fixedClientId ? t.client_id ?? undefined : undefined} editing />
              <SaveButton />
            </form>
          </Disclosure>
          </div>
          <ConfirmDelete action={deleteTask.bind(null, t.id, t.client_id)} label="Delete" question="Delete this task?" />
        </div>
      </div>
    </li>
  );
}

/** Add form + open tasks + a folded "Done" list for one bucket. On a client's page, pass fixedClientId. */
export function TaskList({
  tasks,
  bucket,
  clients,
  fixedClientId,
  emptyText = "Nothing here. Add a task above.",
  addLabel = "+ Add a task",
  openAdd = false,
}: {
  tasks: AdminTask[];
  bucket: TaskBucket;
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
          <TaskFields bucket={bucket} clients={clients} fixedClientId={fixedClientId} />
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

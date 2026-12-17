-- Andy's private task list (Dec 17 2026).
-- Admin only: clients can never see, add or change a task, even one linked to them.
-- A task can optionally point at a client; if that client is ever deleted the task stays, unlinked.

create table public.admin_tasks (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(btrim(title)) between 1 and 300),
  notes      text,
  due_on     date,
  client_id  uuid references public.profiles (id) on delete set null,
  done_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index admin_tasks_open_idx on public.admin_tasks (due_on nulls last, created_at) where done_at is null;
create index admin_tasks_client_idx on public.admin_tasks (client_id);

alter table public.admin_tasks enable row level security;
grant select, insert, update, delete on public.admin_tasks to authenticated;

create policy "admin_tasks: admin" on public.admin_tasks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create trigger admin_tasks_touch before update on public.admin_tasks
  for each row execute function public.touch_updated_at();

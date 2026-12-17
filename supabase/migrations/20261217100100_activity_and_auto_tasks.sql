-- Client activity and automatic tasks (Andy, Dec 17 2026).
--
-- 1. profiles.last_seen_at: when the client last used the portal (admin shows "Last seen").
--    Clients cannot set it directly (guard trigger); only touch_last_seen() writes it, for the
--    caller's own row, at most once every 10 minutes.
-- 2. Every new contact request becomes a task in Andy's Client tasks list, linked to the request.
--    Closing the request ticks the task off. A client marking a Selected For Me piece "Interested"
--    also creates a task. Tasks stay admin-only: these triggers run as SECURITY DEFINER.

-- ---------- 1. last seen ---------------------------------------------------
alter table public.profiles add column last_seen_at timestamptz;

create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = public
as $$
begin
  -- Applies to logged-in portal users; Andy's own SQL editor work is not restricted.
  if current_user = 'authenticated' and not public.is_admin() then
    if new.id            is distinct from old.id
    or new.role          is distinct from old.role
    or new.tier          is distinct from old.tier
    or new.member_number is distinct from old.member_number
    or new.member_since  is distinct from old.member_since
    or new.email         is distinct from old.email
    or new.archived_at   is distinct from old.archived_at
    or new.last_seen_at  is distinct from old.last_seen_at then
      raise exception 'Only Bureau Twelve can change membership details';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_profile_update() from public, anon, authenticated;

create or replace function public.touch_last_seen()
returns void language sql security definer set search_path = public
as $$
  update public.profiles
     set last_seen_at = now()
   where id = auth.uid()
     and (last_seen_at is null or last_seen_at < now() - interval '10 minutes');
$$;
revoke execute on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;

-- ---------- 2. automatic tasks --------------------------------------------
alter table public.admin_tasks
  add column request_id uuid references public.contact_requests (id) on delete set null;
create index admin_tasks_request_idx on public.admin_tasks (request_id);

create or replace function public.task_from_request()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  who   text;
  piece text;
  label text;
begin
  -- Andy filing a request himself does not need a reminder from it.
  if public.is_admin() then return new; end if;
  select coalesce(nullif(btrim(full_name), ''), email) into who from public.profiles where id = new.client_id;
  select btrim(brand || ' ' || model) into piece from public.watches where id = new.watch_id;
  label := case new.type
    when 'cash_offer'         then 'Cash offer request'
    when 'trade'              then 'Trade discussion'
    when 'inventory_interest' then 'Interest in a piece'
    else 'Question'
  end;
  insert into public.admin_tasks (title, notes, client_id, bucket, priority, due_on, request_id)
  values (
    left(label || ': ' || coalesce(who, 'client') || coalesce(', ' || piece, ''), 300),
    new.message,
    new.client_id,
    'client',
    case when new.type in ('cash_offer', 'trade') then 1 else 2 end,
    current_date + 2,
    new.id
  );
  return new;
end $$;
revoke execute on function public.task_from_request() from public, anon, authenticated;

create trigger contact_requests_task after insert on public.contact_requests
  for each row execute function public.task_from_request();

-- Closing a request ticks its task off (and reopening it puts the task back).
create or replace function public.task_follows_request()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'closed' then
      update public.admin_tasks set done_at = now() where request_id = new.id and done_at is null;
    elsif old.status = 'closed' then
      update public.admin_tasks set done_at = null where request_id = new.id and done_at is not null;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.task_follows_request() from public, anon, authenticated;

create trigger contact_requests_task_status after update on public.contact_requests
  for each row execute function public.task_follows_request();

-- A client saying "Interested" to a Selected For Me piece.
create or replace function public.task_from_interest()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  who text;
begin
  if new.response = 'interested' and old.response is distinct from 'interested' and not public.is_admin() then
    select coalesce(nullif(btrim(full_name), ''), email) into who from public.profiles where id = new.client_id;
    insert into public.admin_tasks (title, notes, client_id, bucket, priority, due_on)
    values (
      left('Interested: ' || coalesce(who, 'client') || ', ' || new.description, 300),
      'Marked "Interested" in Selected For Me.',
      new.client_id, 'client', 1, current_date + 1
    );
  end if;
  return new;
end $$;
revoke execute on function public.task_from_interest() from public, anon, authenticated;

create trigger recommendations_interest_task after update on public.recommendations
  for each row execute function public.task_from_interest();

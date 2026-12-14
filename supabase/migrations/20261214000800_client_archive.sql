-- Archive / delete client accounts (Andy, Dec 14 2026).
-- Archiving keeps every record but stops the client signing in (the invite-client/manage-client
-- edge function also bans the login). Only Andy can archive or restore.

alter table public.profiles add column archived_at timestamptz;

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
    or new.archived_at   is distinct from old.archived_at then
      raise exception 'Only Bureau Twelve can change membership details';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_profile_update() from public, anon, authenticated;

-- Monthly estimate refresh skips archived clients (no AI spend on them).
create or replace function public.estimate_queue(p_secret text, p_days int, p_limit int)
returns table (watch_id uuid, brand text, model text, reference text, year int, condition text, includes text, specs text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.ingest_ok(p_secret) then raise exception 'not allowed'; end if;
  return query
    select w.id, w.brand, w.model, w.reference, w.year, w.condition, w.includes, w.specs
    from public.watches w
    join public.profiles p on p.id = w.client_id and p.archived_at is null
    left join lateral (
      select max(e.created_at) as last_at from public.market_estimates e where e.watch_id = w.id
    ) le on true
    where le.last_at is null or le.last_at < now() - make_interval(days => greatest(p_days, 1))
    order by le.last_at nulls first, w.created_at
    limit least(greatest(p_limit, 1), 50);
end $$;

-- =====================================================================
-- Your record and the Grail (Andy, Dec 24 2026)
--   * milestones: how many pieces a client has recorded, and the estimated
--     value of their collection. Written only by the triggers below, never
--     by a client. Once the client has seen one it stays for good, even if
--     the market dips or a watch is sold. One they have NOT seen yet goes
--     away if it no longer holds, so correcting a mistyped value leaves
--     nothing behind.
--   * watches.complications: which distinctions a watch carries. Null means
--     "work it out from the model and details" (src/lib/distinctions.ts);
--     Andy can set the list himself.
--   * grails: the one watch a client would wait for. The client names it;
--     its status and note are Andy's. Once we are on the trail only Andy can
--     change it. Found grails are kept, and the client can name another.
-- =====================================================================

-- ---------- milestones ---------------------------------------------------
create table public.milestones (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('pieces', 'value')),
  threshold  numeric(12, 0) not null check (threshold > 0),
  watch_id   uuid references public.watches (id) on delete set null,  -- the watch that brought them there
  reached_at timestamptz not null default now(),
  seen_at    timestamptz,
  unique (client_id, kind, threshold)
);
create index on public.milestones (watch_id);
alter table public.milestones enable row level security;
revoke all on public.milestones from anon, authenticated;
grant select, delete on public.milestones to authenticated;
create policy "milestones: read own" on public.milestones for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy "milestones: admin delete" on public.milestones for delete to authenticated
  using (public.is_admin());
create policy "two-step sign-in" on public.milestones as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

-- The estimated collection value exactly as the portal shows it: for each watch the newest estimate with a
-- figure, at its midpoint. Keep in step with estimatedTotal() in src/lib/collection.ts.
create or replace function private.collection_value(p_client uuid)
returns numeric language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(cur.mid), 0)
    from public.watches w
    cross join lateral (
      select (coalesce(e.retail_low, e.retail_estimate) + coalesce(e.retail_high, e.retail_estimate)) / 2 as mid
        from public.market_estimates e
       where e.watch_id = w.id
         and (e.retail_estimate is not null or (e.retail_low is not null and e.retail_high is not null))
       order by e.created_at desc
       limit 1
    ) cur
   where w.client_id = p_client;
$$;

-- The steps themselves. Keep in step with PIECE_STEPS and VALUE_STEPS in src/lib/milestones.ts.
create or replace function private.update_milestones(p_client uuid, p_watch uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  pieces int;
  total  numeric;
begin
  -- Nothing to do while a client is being deleted.
  if not exists (select 1 from public.profiles where id = p_client and role = 'client') then return; end if;
  select count(*) into pieces from public.watches where client_id = p_client;
  total := private.collection_value(p_client);

  delete from public.milestones m
   where m.client_id = p_client and m.seen_at is null
     and m.threshold > case m.kind when 'pieces' then pieces else total end;

  insert into public.milestones (client_id, kind, threshold, watch_id)
  select p_client, s.kind, s.threshold, p_watch
    from (
      select 'pieces' as kind, unnest(array[1, 3, 6, 12, 24])::numeric as threshold
      union all
      select 'value', unnest(array[20000, 50000, 100000, 250000, 500000, 1000000, 2000000, 5000000])::numeric
    ) s
   where s.threshold <= case s.kind when 'pieces' then pieces else total end
  on conflict (client_id, kind, threshold) do nothing;
end $$;

create or replace function private.milestones_from_watch()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then perform private.update_milestones(old.client_id, null);
  else perform private.update_milestones(new.client_id, new.id);
  end if;
  return null;
end $$;

create or replace function private.milestones_from_estimate()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  w     uuid := case when tg_op = 'DELETE' then old.watch_id else new.watch_id end;
  owner uuid;
begin
  select client_id into owner from public.watches where id = w;
  if owner is not null then perform private.update_milestones(owner, w); end if;
  return null;
end $$;

revoke all on function private.collection_value(uuid)          from public, anon, authenticated;
revoke all on function private.update_milestones(uuid, uuid)   from public, anon, authenticated;
revoke all on function private.milestones_from_watch()         from public, anon, authenticated;
revoke all on function private.milestones_from_estimate()      from public, anon, authenticated;

create trigger watches_milestones after insert or delete on public.watches
  for each row execute function private.milestones_from_watch();
create trigger estimates_milestones after insert or update or delete on public.market_estimates
  for each row execute function private.milestones_from_estimate();

-- The client closes the card that announces a milestone.
create or replace function public.mark_milestones_seen(p_ids uuid[])
returns void language sql security definer set search_path = ''
as $$
  update public.milestones set seen_at = now()
   where id = any (p_ids) and client_id = auth.uid() and seen_at is null and public.mfa_ok();
$$;
revoke execute on function public.mark_milestones_seen(uuid[]) from public, anon;
grant execute on function public.mark_milestones_seen(uuid[]) to authenticated;

-- Collections that already exist.
select private.update_milestones(id, null) from public.profiles where role = 'client';
update public.milestones m
   set watch_id = w.id, reached_at = w.created_at
  from (select id, client_id, created_at, row_number() over (partition by client_id order by created_at, id) as nth
          from public.watches) w
 where m.kind = 'pieces' and w.client_id = m.client_id and w.nth = m.threshold;

-- ---------- distinctions ---------------------------------------------------
alter table public.watches add column complications text[]
  check (complications <@ array['chronograph', 'gmt', 'moon', 'diver', 'shaped', 'annual', 'world', 'perpetual',
                                'split', 'openworked', 'tourbillon', 'repeater']);

create or replace function public.guard_watch_write()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.client_id := auth.uid();
      new.added_by_client := true;
      new.complications := null;
    elsif new.client_id is distinct from old.client_id
       or new.added_by_client is distinct from old.added_by_client then
      raise exception 'Only Bureau Twelve can move a watch or change who recorded it';
    elsif new.complications is distinct from old.complications then
      raise exception 'Only Bureau Twelve can set distinctions';
    end if;
  end if;
  return new;
end $$;

-- ---------- the Grail --------------------------------------------------------
create table public.grails (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  brand            text not null check (length(btrim(brand)) between 1 and 80),
  model            text not null check (length(btrim(model)) between 1 and 120),
  reference        text check (length(reference) <= 60),
  status           text not null default 'sought' check (status in ('sought', 'trail', 'found')),
  andy_note        text check (length(andy_note) <= 600),
  note_on          date,
  sought_since     date not null default current_date,
  found_on         date,
  watch_id         uuid references public.watches (id) on delete set null,         -- the piece, once it is theirs
  wishlist_item_id uuid references public.wishlist_items (id) on delete set null,  -- the wish it came from
  -- How it is drawn. Null = worked out from the name (src/lib/grail.ts).
  drawing          text check (drawing in ('classic', 'chronograph', 'diver', 'gmt', 'calendar', 'rectangular')),
  dial             text check (dial in ('blue', 'black', 'silver', 'green', 'champagne', 'brown', 'grey')),
  metal            text check (metal in ('steel', 'gold', 'rose')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (status <> 'found' or found_on is not null)
);
create unique index grails_one_open on public.grails (client_id) where status <> 'found';
create index on public.grails (client_id);
create index on public.grails (watch_id);
create index on public.grails (wishlist_item_id);
create trigger grails_touch before update on public.grails
  for each row execute function public.touch_updated_at();

create or replace function public.guard_grail_write()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.client_id := auth.uid();
      new.status := 'sought';
      new.sought_since := current_date;
      new.andy_note := null;
      new.note_on := null;
      new.found_on := null;
      new.watch_id := null;
      new.drawing := null;
      new.dial := null;
      new.metal := null;
    else
      if new.client_id    is distinct from old.client_id
      or new.status       is distinct from old.status
      or new.andy_note    is distinct from old.andy_note
      or new.note_on      is distinct from old.note_on
      or new.sought_since is distinct from old.sought_since
      or new.found_on     is distinct from old.found_on
      or new.watch_id     is distinct from old.watch_id
      or new.drawing      is distinct from old.drawing
      or new.dial         is distinct from old.dial
      or new.metal        is distinct from old.metal then
        raise exception 'Only Bureau Twelve can change the search';
      end if;
      -- A different watch: the search starts again.
      if new.brand is distinct from old.brand or new.model is distinct from old.model then
        new.sought_since := current_date;
        new.andy_note := null;
        new.note_on := null;
        new.drawing := null;
        new.dial := null;
        new.metal := null;
      end if;
    end if;
  end if;
  -- Whoever writes: linked rows must belong to the same client.
  if new.watch_id is not null and (tg_op = 'INSERT' or new.watch_id is distinct from old.watch_id)
     and not exists (select 1 from public.watches where id = new.watch_id and client_id = new.client_id) then
    raise exception 'That watch is not in this collection';
  end if;
  if new.wishlist_item_id is not null and (tg_op = 'INSERT' or new.wishlist_item_id is distinct from old.wishlist_item_id)
     and not exists (select 1 from public.wishlist_items where id = new.wishlist_item_id and client_id = new.client_id) then
    raise exception 'That piece is not on this wishlist';
  end if;
  return new;
end $$;
revoke execute on function public.guard_grail_write() from public, anon, authenticated;
create trigger grails_guard before insert or update on public.grails
  for each row execute function public.guard_grail_write();

alter table public.grails enable row level security;
revoke all on public.grails from anon;
grant select, insert, update, delete on public.grails to authenticated;
create policy "grails: read own" on public.grails for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy "grails: name own" on public.grails for insert to authenticated
  with check (client_id = auth.uid() or public.is_admin());
create policy "grails: change own until on the trail" on public.grails for update to authenticated
  using ((client_id = auth.uid() and status = 'sought') or public.is_admin())
  with check ((client_id = auth.uid() and status = 'sought') or public.is_admin());
create policy "grails: admin delete" on public.grails for delete to authenticated
  using (public.is_admin());
create policy "two-step sign-in" on public.grails as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

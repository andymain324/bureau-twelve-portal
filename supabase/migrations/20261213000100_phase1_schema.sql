-- =====================================================================
-- Bureau Twelve client portal: Phase 1 schema and security rules
--
-- Golden rule: every table has row-level security (RLS) switched on.
-- A client can only ever read or change rows that belong to them.
-- The admin (Andy) can read and change everything.
-- Fields that are admin-only (serial number, purchase price, private
-- notes) live in separate admin-only tables, so they can never leak.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Types ----------------------------------------------------
create type public.user_role      as enum ('admin', 'client');
create type public.client_tier    as enum ('client', 'collector', 'the_twelve');
create type public.watch_signal   as enum ('keep', 'open_to_offers', 'would_trade');
create type public.file_kind      as enum ('photo', 'document');
create type public.rec_response   as enum ('interested', 'pass');
create type public.contact_type   as enum ('question', 'cash_offer', 'trade', 'inventory_interest');
create type public.contact_status as enum ('new', 'in_progress', 'closed');

-- ---------- Helper: updated_at --------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- profiles -------------------------------------------------
-- One row per login. Created automatically when a user is invited.
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null default '',
  email         text not null default '',
  phone         text,
  preferences   text,                       -- client may edit
  role          public.user_role   not null default 'client',
  tier          public.client_tier not null default 'client',
  member_number integer unique,
  member_since  date not null default current_date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Andy's private notes about a client. Admin only, never visible to the client.
create table public.client_notes (
  client_id  uuid primary key references public.profiles (id) on delete cascade,
  notes      text not null default '',
  updated_at timestamptz not null default now()
);

-- is_admin(): true when the logged-in person is the admin.
-- SECURITY DEFINER so it can read profiles without tripping RLS recursion.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- New login -> new client profile. Always 'client'; only the admin can promote.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''),
          coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Clients may edit their name, phone and preferences only.
-- Role, tier, member number, member since and email are locked for them.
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
    or new.email         is distinct from old.email then
      raise exception 'Only Bureau Twelve can change membership details';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- watches --------------------------------------------------
create table public.watches (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.profiles (id) on delete cascade,
  brand         text not null,
  model         text not null,
  reference     text,
  year          integer,
  purchase_date date,
  condition     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on public.watches (client_id);
create trigger watches_touch before update on public.watches
  for each row execute function public.touch_updated_at();

-- Admin-only facts about a watch. Clients have no access to this table at all.
create table public.watch_private (
  watch_id       uuid primary key references public.watches (id) on delete cascade,
  serial         text,
  purchase_price numeric(12, 2),
  updated_at     timestamptz not null default now()
);

-- Helper: does this watch belong to the logged-in client?
create or replace function public.owns_watch(w uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.watches where id = w and client_id = auth.uid());
$$;
revoke all on function public.owns_watch(uuid) from public;
grant execute on function public.owns_watch(uuid) to authenticated;

-- ---------- valuations ----------------------------------------------
create table public.valuations (
  id              uuid primary key default gen_random_uuid(),
  watch_id        uuid not null references public.watches (id) on delete cascade,
  estimated_value numeric(12, 2) not null check (estimated_value >= 0),
  valued_on       date not null default current_date,
  note            text,
  created_at      timestamptz not null default now()
);
create index on public.valuations (watch_id, valued_on desc);

-- ---------- signals (one per watch, set by the client) ---------------
create table public.signals (
  watch_id   uuid primary key references public.watches (id) on delete cascade,
  status     public.watch_signal not null default 'keep',
  updated_at timestamptz not null default now()
);
create trigger signals_touch before update on public.signals
  for each row execute function public.touch_updated_at();

-- ---------- watch files (photos, box/papers/receipts) ----------------
-- The file itself lives in the private 'watch-files' storage bucket at
-- <client_id>/<watch_id>/<filename>. This table holds the label.
create table public.watch_files (
  id           uuid primary key default gen_random_uuid(),
  watch_id     uuid not null references public.watches (id) on delete cascade,
  kind         public.file_kind not null,
  label        text not null,
  storage_path text not null unique,
  created_at   timestamptz not null default now()
);
create index on public.watch_files (watch_id);

-- ---------- wishlist -------------------------------------------------
create table public.wishlist_items (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.profiles (id) on delete cascade,
  brand          text not null,
  model          text not null,
  reference      text,
  notes          text,
  target_budget  numeric(12, 2) check (target_budget is null or target_budget >= 0),
  priority       smallint not null default 2 check (priority between 1 and 3), -- 1 high, 3 low
  queue_position integer,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on public.wishlist_items (client_id);
create trigger wishlist_touch before update on public.wishlist_items
  for each row execute function public.touch_updated_at();

-- ---------- recommendations (Andy -> client) -------------------------
create table public.recommendations (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.profiles (id) on delete cascade,
  description   text not null,
  price         numeric(12, 2),
  photo_path    text,           -- in the private 'recommendation-photos' bucket: <client_id>/<file>
  why_note      text not null,
  response      public.rec_response,
  responded_at  timestamptz,
  created_at    timestamptz not null default now()
);
create index on public.recommendations (client_id, created_at desc);

-- Clients may only set their response; every other field is Andy's.
create or replace function public.guard_recommendation_update()
returns trigger language plpgsql set search_path = public
as $$
begin
  -- Applies to logged-in portal users; Andy's own SQL editor work is not restricted.
  if current_user = 'authenticated' and not public.is_admin() then
    if new.id          is distinct from old.id
    or new.client_id   is distinct from old.client_id
    or new.description is distinct from old.description
    or new.price       is distinct from old.price
    or new.photo_path  is distinct from old.photo_path
    or new.why_note    is distinct from old.why_note
    or new.created_at  is distinct from old.created_at then
      raise exception 'Clients can only respond to a recommendation';
    end if;
    new.responded_at := now();
  end if;
  return new;
end $$;
create trigger recommendations_guard before update on public.recommendations
  for each row execute function public.guard_recommendation_update();

-- ---------- contact requests (client -> Andy) ------------------------
create table public.contact_requests (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  type        public.contact_type not null,
  message     text not null check (length(message) between 1 and 5000),
  watch_id    uuid references public.watches (id) on delete set null, -- optional: which of their watches
  status      public.contact_status not null default 'new',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.contact_requests (client_id, created_at desc);
create trigger contact_touch before update on public.contact_requests
  for each row execute function public.touch_updated_at();

-- A client cannot attach someone else's watch to a request.
create or replace function public.guard_contact_insert()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    new.status := 'new';
    if new.watch_id is not null and not public.owns_watch(new.watch_id) then
      raise exception 'That watch is not in your collection';
    end if;
  end if;
  return new;
end $$;
create trigger contact_guard before insert on public.contact_requests
  for each row execute function public.guard_contact_insert();

-- =====================================================================
-- ROW-LEVEL SECURITY
-- =====================================================================
alter table public.profiles         enable row level security;
alter table public.client_notes     enable row level security;
alter table public.watches          enable row level security;
alter table public.watch_private    enable row level security;
alter table public.valuations       enable row level security;
alter table public.signals          enable row level security;
alter table public.watch_files      enable row level security;
alter table public.wishlist_items   enable row level security;
alter table public.recommendations  enable row level security;
alter table public.contact_requests enable row level security;

-- Logged-in users may use these tables; the RLS policies below decide which rows.
-- (Granted explicitly so we don't depend on the project's "auto-grant" setting.)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Anonymous visitors get nothing, anywhere.
revoke all on all tables in schema public from anon;

-- profiles
create policy "profiles: read own"  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "profiles: edit own"  on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy "profiles: admin delete" on public.profiles for delete to authenticated
  using (public.is_admin());

-- client_notes and watch_private: admin only
create policy "client_notes: admin" on public.client_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "watch_private: admin" on public.watch_private for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- watches: client reads own; only admin adds/edits/removes
create policy "watches: read own" on public.watches for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy "watches: admin write" on public.watches for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- valuations: client reads for own watches; admin writes
create policy "valuations: read own" on public.valuations for select to authenticated
  using (public.owns_watch(watch_id) or public.is_admin());
create policy "valuations: admin write" on public.valuations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- signals: client reads and sets the signal on their own watches
create policy "signals: read own" on public.signals for select to authenticated
  using (public.owns_watch(watch_id) or public.is_admin());
create policy "signals: insert own" on public.signals for insert to authenticated
  with check (public.owns_watch(watch_id) or public.is_admin());
create policy "signals: update own" on public.signals for update to authenticated
  using (public.owns_watch(watch_id) or public.is_admin())
  with check (public.owns_watch(watch_id) or public.is_admin());

-- watch_files: client reads labels for own watches; admin writes
create policy "watch_files: read own" on public.watch_files for select to authenticated
  using (public.owns_watch(watch_id) or public.is_admin());
create policy "watch_files: admin write" on public.watch_files for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- wishlist: client fully manages own list
create policy "wishlist: own" on public.wishlist_items for all to authenticated
  using (client_id = auth.uid() or public.is_admin())
  with check (client_id = auth.uid() or public.is_admin());

-- recommendations: client reads own and responds; admin creates
create policy "recs: read own" on public.recommendations for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy "recs: respond own" on public.recommendations for update to authenticated
  using (client_id = auth.uid() or public.is_admin())
  with check (client_id = auth.uid() or public.is_admin());
create policy "recs: admin insert" on public.recommendations for insert to authenticated
  with check (public.is_admin());
create policy "recs: admin delete" on public.recommendations for delete to authenticated
  using (public.is_admin());

-- contact requests: client creates and reads own; admin manages
create policy "contact: read own" on public.contact_requests for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
create policy "contact: create own" on public.contact_requests for insert to authenticated
  with check (client_id = auth.uid() or public.is_admin());
create policy "contact: admin update" on public.contact_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "contact: admin delete" on public.contact_requests for delete to authenticated
  using (public.is_admin());

-- =====================================================================
-- FILE STORAGE (private buckets; files reached only via short-lived links)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('watch-files', 'watch-files', false),
       ('recommendation-photos', 'recommendation-photos', false)
on conflict (id) do nothing;

-- Files are stored under a folder named after the client's id,
-- so "first folder = my id" means "this file is mine".
create policy "files: client reads own" on storage.objects for select to authenticated
  using (
    bucket_id in ('watch-files', 'recommendation-photos')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
create policy "files: admin uploads" on storage.objects for insert to authenticated
  with check (bucket_id in ('watch-files', 'recommendation-photos') and public.is_admin());
create policy "files: admin updates" on storage.objects for update to authenticated
  using (bucket_id in ('watch-files', 'recommendation-photos') and public.is_admin());
create policy "files: admin deletes" on storage.objects for delete to authenticated
  using (bucket_id in ('watch-files', 'recommendation-photos') and public.is_admin());

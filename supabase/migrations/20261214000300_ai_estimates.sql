-- =====================================================================
-- Bureau Twelve Intelligence (Andy, Dec 14 2026)
--   * AI reference lookup fills brand/model/specs (suggestion only).
--   * AI market estimates per watch, clearly labelled, dated:
--       retail market estimate  -> visible to the watch's owner
--       trade / dealer estimate -> ADMIN ONLY (separate table)
--   * Andy's manual cash offer per watch, shown to the client only
--     when Andy ticks "show to client".
--   * Estimates are written only by the server (cron + actions) through
--     SECURITY DEFINER functions that require a shared secret, so a client
--     can never write or alter an estimate. The app still never uses the
--     Supabase service-role key.
-- =====================================================================

alter table public.watches add column specs text check (specs is null or length(specs) <= 400);

-- ---------- server secret (not readable by any API role) ----------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_secrets (name text primary key, value text not null);
insert into private.app_secrets (name, value)
values ('ingest', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

create or replace function private.ingest_ok(p_secret text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.app_secrets s where s.name = 'ingest' and s.value = p_secret)
     and length(coalesce(p_secret, '')) >= 32;
$$;
revoke all on function private.ingest_ok(text) from public, anon, authenticated;

-- ---------- tables -------------------------------------------------------
create table public.market_estimates (
  id               uuid primary key default gen_random_uuid(),
  watch_id         uuid not null references public.watches (id) on delete cascade,
  retail_estimate  numeric(12, 2) check (retail_estimate is null or retail_estimate >= 0),
  retail_low       numeric(12, 2) check (retail_low is null or retail_low >= 0),
  retail_high      numeric(12, 2) check (retail_high is null or retail_high >= 0),
  summary          text check (summary is null or length(summary) <= 1200),
  sources          jsonb not null default '[]'::jsonb,
  model            text,
  created_at       timestamptz not null default now()
);
create index on public.market_estimates (watch_id, created_at desc);

-- Trade figures live apart so a client query can never return them.
create table public.market_estimates_trade (
  estimate_id     uuid primary key references public.market_estimates (id) on delete cascade,
  trade_estimate  numeric(12, 2) check (trade_estimate is null or trade_estimate >= 0),
  trade_low       numeric(12, 2) check (trade_low is null or trade_low >= 0),
  trade_high      numeric(12, 2) check (trade_high is null or trade_high >= 0),
  trade_note      text check (trade_note is null or length(trade_note) <= 1200)
);

create table public.cash_offers (
  watch_id        uuid primary key references public.watches (id) on delete cascade,
  amount          numeric(12, 2) not null check (amount >= 0),
  note            text check (note is null or length(note) <= 600),
  show_to_client  boolean not null default false,
  updated_at      timestamptz not null default now()
);
create trigger cash_offers_touch before update on public.cash_offers
  for each row execute function public.touch_updated_at();

-- Light usage log so AI lookups can be rate-limited per person.
create table public.ai_lookups (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('reference', 'estimate')),
  created_at  timestamptz not null default now()
);
create index on public.ai_lookups (user_id, created_at desc);

alter table public.market_estimates       enable row level security;
alter table public.market_estimates_trade enable row level security;
alter table public.cash_offers            enable row level security;
alter table public.ai_lookups             enable row level security;

grant select, insert, update, delete on public.market_estimates, public.market_estimates_trade,
  public.cash_offers, public.ai_lookups to authenticated;
revoke all on public.market_estimates, public.market_estimates_trade, public.cash_offers, public.ai_lookups from anon;

create policy "market_estimates: read own" on public.market_estimates for select to authenticated
  using (public.owns_watch(watch_id) or public.is_admin());
create policy "market_estimates: admin write" on public.market_estimates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "market_estimates_trade: admin" on public.market_estimates_trade for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "cash_offers: client sees shown offers" on public.cash_offers for select to authenticated
  using ((public.owns_watch(watch_id) and show_to_client) or public.is_admin());
create policy "cash_offers: admin write" on public.cash_offers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "ai_lookups: own" on public.ai_lookups for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "ai_lookups: log own" on public.ai_lookups for insert to authenticated
  with check (user_id = auth.uid());

-- ---------- server-only functions (need the secret) ----------------------
-- Watches whose newest estimate is older than p_days (or that have none).
create or replace function public.estimate_queue(p_secret text, p_days int, p_limit int)
returns table (watch_id uuid, brand text, model text, reference text, year int, condition text, includes text, specs text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.ingest_ok(p_secret) then raise exception 'not allowed'; end if;
  return query
    select w.id, w.brand, w.model, w.reference, w.year, w.condition, w.includes, w.specs
    from public.watches w
    left join lateral (
      select max(e.created_at) as last_at from public.market_estimates e where e.watch_id = w.id
    ) le on true
    where le.last_at is null or le.last_at < now() - make_interval(days => greatest(p_days, 1))
    order by le.last_at nulls first, w.created_at
    limit least(greatest(p_limit, 1), 50);
end $$;

-- One watch's details for an on-demand estimate.
create or replace function public.estimate_watch(p_secret text, p_watch_id uuid)
returns table (watch_id uuid, brand text, model text, reference text, year int, condition text, includes text, specs text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.ingest_ok(p_secret) then raise exception 'not allowed'; end if;
  return query
    select w.id, w.brand, w.model, w.reference, w.year, w.condition, w.includes, w.specs
    from public.watches w where w.id = p_watch_id;
end $$;

create or replace function public.record_market_estimate(
  p_secret text, p_watch_id uuid,
  p_retail numeric, p_retail_low numeric, p_retail_high numeric,
  p_trade numeric, p_trade_low numeric, p_trade_high numeric,
  p_summary text, p_trade_note text, p_sources jsonb, p_model text
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare new_id uuid;
begin
  if not private.ingest_ok(p_secret) then raise exception 'not allowed'; end if;
  insert into public.market_estimates (watch_id, retail_estimate, retail_low, retail_high, summary, sources, model)
  values (p_watch_id, p_retail, p_retail_low, p_retail_high, left(p_summary, 1200),
          coalesce(p_sources, '[]'::jsonb), left(p_model, 80))
  returning id into new_id;
  insert into public.market_estimates_trade (estimate_id, trade_estimate, trade_low, trade_high, trade_note)
  values (new_id, p_trade, p_trade_low, p_trade_high, left(p_trade_note, 1200));
  return new_id;
end $$;

revoke all on function public.estimate_queue(text, int, int) from public;
revoke all on function public.estimate_watch(text, uuid) from public;
revoke all on function public.record_market_estimate(text, uuid, numeric, numeric, numeric, numeric, numeric, numeric, text, text, jsonb, text) from public;
grant execute on function public.estimate_queue(text, int, int) to anon, authenticated;
grant execute on function public.estimate_watch(text, uuid) to anon, authenticated;
grant execute on function public.record_market_estimate(text, uuid, numeric, numeric, numeric, numeric, numeric, numeric, text, text, jsonb, text) to anon, authenticated;

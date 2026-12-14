-- =====================================================================
-- Valuation display (Andy's polish review, Dec 14 2026)
--   * Market estimates gain liquidity (liquid/steady/slow) and a typical
--     time to sell privately ("60–90 days", "3–6 months"...).
--   * Andy's cash offers gain an expiry date.
--   * Optional "Andy's note" per watch, shown under the market estimate.
--     Separate admin-written table so a client can never write it, even on
--     a watch they added themselves.
-- =====================================================================

alter table public.market_estimates
  add column liquidity text check (liquidity in ('liquid', 'steady', 'slow')),
  add column time_to_sell text check (time_to_sell is null or length(time_to_sell) <= 40);

alter table public.cash_offers add column expires_on date;

create table public.watch_notes (
  watch_id    uuid primary key references public.watches (id) on delete cascade,
  note        text not null check (length(note) between 1 and 300),
  updated_at  timestamptz not null default now()
);
create trigger watch_notes_touch before update on public.watch_notes
  for each row execute function public.touch_updated_at();
alter table public.watch_notes enable row level security;
grant select, insert, update, delete on public.watch_notes to authenticated;
revoke all on public.watch_notes from anon;
create policy "watch_notes: owner reads" on public.watch_notes for select to authenticated
  using (public.owns_watch(watch_id) or public.is_admin());
create policy "watch_notes: admin writes" on public.watch_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Recording an estimate now also stores liquidity and time to sell. Same secret rule.
drop function public.record_market_estimate(text, uuid, numeric, numeric, numeric, numeric, numeric, numeric, text, text, jsonb, text);
create function public.record_market_estimate(
  p_secret text, p_watch_id uuid,
  p_retail numeric, p_retail_low numeric, p_retail_high numeric,
  p_trade numeric, p_trade_low numeric, p_trade_high numeric,
  p_summary text, p_trade_note text, p_sources jsonb, p_model text,
  p_liquidity text default null, p_time_to_sell text default null
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare new_id uuid;
begin
  if not private.ingest_ok(p_secret) then raise exception 'not allowed'; end if;
  insert into public.market_estimates (watch_id, retail_estimate, retail_low, retail_high, summary, sources, model, liquidity, time_to_sell)
  values (p_watch_id, p_retail, p_retail_low, p_retail_high, left(p_summary, 1200),
          coalesce(p_sources, '[]'::jsonb), left(p_model, 80),
          case when p_liquidity in ('liquid', 'steady', 'slow') then p_liquidity end, left(p_time_to_sell, 40))
  returning id into new_id;
  insert into public.market_estimates_trade (estimate_id, trade_estimate, trade_low, trade_high, trade_note)
  values (new_id, p_trade, p_trade_low, p_trade_high, left(p_trade_note, 1200));
  return new_id;
end $$;
revoke all on function public.record_market_estimate(text, uuid, numeric, numeric, numeric, numeric, numeric, numeric, text, text, jsonb, text, text, text) from public;
grant execute on function public.record_market_estimate(text, uuid, numeric, numeric, numeric, numeric, numeric, numeric, text, text, jsonb, text, text, text) to anon, authenticated;

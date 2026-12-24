-- =====================================================================
-- Andy can set or correct a watch's market estimate (Andy, Dec 24 2026)
--   * market_estimates.by_andy marks a value he entered himself. The client
--     sees it in place of the automatic one, and it counts in their total.
--   * The monthly automatic refresh leaves those watches alone, so his
--     number is never overwritten. "Refresh now" goes back to automatic.
--   * Who may write is unchanged: admin only (existing policy).
-- =====================================================================
alter table public.market_estimates add column by_andy boolean not null default false;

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
    -- The value the client sees now: the newest one that has a figure.
    left join lateral (
      select e.by_andy from public.market_estimates e
       where e.watch_id = w.id and coalesce(e.retail_estimate, e.retail_low) is not null
       order by e.created_at desc limit 1
    ) cur on true
    where (le.last_at is null or le.last_at < now() - make_interval(days => greatest(p_days, 1)))
      and not coalesce(cur.by_andy, false)
    order by le.last_at nulls first, w.created_at
    limit least(greatest(p_limit, 1), 50);
end $$;

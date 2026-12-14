-- Tidy-ups from Supabase's security advisor.
-- 1. Fixed search_path on the updated_at helper.
alter function public.touch_updated_at() set search_path = public;

-- 2. Trigger-only functions should never be callable through the API.
--    (Triggers still run them; this only removes direct calls.)
revoke execute on function public.handle_new_user()       from public, anon, authenticated;
revoke execute on function public.enforce_twelve_cap()    from public, anon, authenticated;
revoke execute on function public.guard_profile_update()  from public, anon, authenticated;
revoke execute on function public.guard_recommendation_update() from public, anon, authenticated;
revoke execute on function public.guard_contact_insert()  from public, anon, authenticated;
revoke execute on function public.guard_wishlist_write()  from public, anon, authenticated;
revoke execute on function public.touch_updated_at()      from public, anon, authenticated;

-- 3. Supabase's own "auto-enable RLS" helper (present when that project option is on).
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- is_admin() and owns_watch() stay callable by logged-in users on purpose:
-- the privacy rules use them, and they only answer yes/no about the caller.

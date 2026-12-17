-- Two-step sign-in (Andy, Dec 17 2026). Optional for each person: turned on from their Account page
-- with an authenticator app (Supabase MFA, TOTP).
--
-- The portal asks for the 6-digit code after the password, but that alone would only protect the
-- website. These RESTRICTIVE policies make the database itself refuse a session that has not yet
-- entered its code (assurance level aal1) for anyone who has two-step sign-in turned on. People
-- without it are unaffected. Every table in public gets the policy, plus Storage.
--
-- IMPORTANT for future migrations: any NEW table in public must also get this policy:
--   create policy "two-step sign-in" on public.<table> as restrictive for all to authenticated
--     using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

create or replace function public.mfa_ok()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
         where f.user_id = auth.uid() and f.status = 'verified'
      );
$$;
revoke execute on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format(
      'create policy "two-step sign-in" on public.%I as restrictive for all to authenticated
         using ((select public.mfa_ok())) with check ((select public.mfa_ok()))', t);
  end loop;
end $$;

create policy "two-step sign-in" on storage.objects as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

-- One-week invitations and the first-visit guide (Andy, Dec 24 2026).
--
-- Supabase's own invitation links can last 24 hours at most, and email scanners can use them up. So the
-- portal keeps its own invitations: the email carries a random key, only its SHA-256 hash is stored here,
-- and it is valid for 7 days. An expired link can be exchanged for a fresh one, which is always
-- emailed to the address on file (never shown on screen).
--
-- The functions below are for the `client-invitations` Edge Function only (service_role). Clients and
-- visitors can call none of them; Andy can read the table to see who has accepted.

create table public.invitations (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.profiles (id) on delete cascade,
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  by_client    boolean not null default false,   -- true when the client asked for a fresh link
  sent_at      timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz
);
create index invitations_client_idx on public.invitations (client_id, sent_at desc);

alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant select on public.invitations to authenticated;
create policy "admin reads invitations" on public.invitations for select to authenticated
  using ((select public.is_admin()));
create policy "two-step sign-in" on public.invitations as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

-- Record an invitation that has just been emailed. Earlier links for the same client stop working.
create or replace function public.invitation_issue(p_client uuid, p_hash text, p_by_client boolean)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare until timestamptz;
begin
  if not exists (select 1 from public.profiles where id = p_client and role = 'client' and archived_at is null) then
    raise exception 'not an active client';
  end if;
  update public.invitations set expires_at = now()
   where client_id = p_client and accepted_at is null and expires_at > now();
  insert into public.invitations (client_id, token_hash, by_client)
    values (p_client, p_hash, p_by_client) returning expires_at into until;
  return until;
end $$;

-- What does this link mean right now? No row = unknown link.
--   valid / expired / accepted (they already have a login) / inactive (archived)
-- can_renew: at most one fresh link every 2 minutes and 5 a day per client.
create or replace function public.invitation_status(p_hash text)
returns table (client_id uuid, state text, email text, full_name text, can_renew boolean)
language sql stable security definer set search_path = ''
as $$
  select p.id,
         case when p.archived_at is not null then 'inactive'
              when u.email_confirmed_at is not null then 'accepted'
              when i.expires_at > now() then 'valid'
              else 'expired' end,
         u.email::text, p.full_name,
         not exists (select 1 from public.invitations r
                      where r.client_id = p.id and r.sent_at > now() - interval '2 minutes')
           and (select count(*) from public.invitations r
                 where r.client_id = p.id and r.sent_at > now() - interval '1 day') < 5
    from public.invitations i
    join public.profiles p on p.id = i.client_id and p.role = 'client'
    join auth.users u on u.id = p.id
   where i.token_hash = p_hash;
$$;

-- Use the invitation, once. Returns the client, or null if the link can no longer be used. Someone who
-- already has a login is refused, so an invitation can never change an existing password.
create or replace function public.invitation_claim(p_hash text)
returns uuid language sql security definer set search_path = ''
as $$
  update public.invitations i set accepted_at = now()
    from public.profiles p, auth.users u
   where i.token_hash = p_hash and i.accepted_at is null and i.expires_at > now()
     and p.id = i.client_id and p.role = 'client' and p.archived_at is null
     and u.id = p.id and u.email_confirmed_at is null
  returning i.client_id;
$$;

-- Hand the invitation back if setting the password failed.
create or replace function public.invitation_release(p_hash text)
returns void language sql security definer set search_path = ''
as $$ update public.invitations set accepted_at = null where token_hash = p_hash; $$;

revoke execute on function public.invitation_issue(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.invitation_status(text) from public, anon, authenticated;
revoke execute on function public.invitation_claim(text) from public, anon, authenticated;
revoke execute on function public.invitation_release(text) from public, anon, authenticated;
grant execute on function public.invitation_issue(uuid, text, boolean) to service_role;
grant execute on function public.invitation_status(text) to service_role;
grant execute on function public.invitation_claim(text) to service_role;
grant execute on function public.invitation_release(text) to service_role;

-- First-visit guide: null until the client has finished or skipped it. Clients set their own.
alter table public.profiles add column welcomed_at timestamptz;

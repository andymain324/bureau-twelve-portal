-- Email notices (Andy, Dec 17 2026): a short email when Andy selects a piece for a client or posts a
-- cash offer. Each client can turn them off on their Account page (on by default).
alter table public.profiles add column email_updates boolean not null default true;

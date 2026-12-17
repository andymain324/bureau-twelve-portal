-- Task buckets and priority (Andy, Dec 17 2026).
-- bucket: 'client' (sourcing, deals, anything for a client) or 'general' (running the business).
-- priority: 1 = high, 2 = medium, 3 = low (same scale as wishlist_items.priority). Changeable any time.

alter table public.admin_tasks
  add column bucket   text     not null default 'general' check (bucket in ('client', 'general')),
  add column priority smallint not null default 2        check (priority between 1 and 3);

-- Tasks already linked to a client belong in the client bucket.
update public.admin_tasks set bucket = 'client' where client_id is not null;

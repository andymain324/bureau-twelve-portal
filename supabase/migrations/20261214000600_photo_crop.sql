-- Andy can re-crop any watch photo: crop centre (0–100 %, 50/50 = middle) and zoom (1 = as framed).
-- Clients have no update policy on watch_files, so only Andy (admin write policy) can change these.
alter table public.watch_files
  add column focus_x smallint not null default 50 check (focus_x between 0 and 100),
  add column focus_y smallint not null default 50 check (focus_y between 0 and 100),
  add column zoom numeric(3,2) not null default 1 check (zoom between 1 and 3);

-- "Includes" for each watch (Andy's list, Dec 14 2026). Condition stays free text in the
-- database (older entries are kept) but the forms now offer Andy's standard dropdown.
alter table public.watches add column includes text
  check (includes is null or includes in
    ('Complete Original Set', 'Box & Papers', 'Papers Only', 'Box Only', 'Naked / Watch Only'));

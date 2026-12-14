-- Andy, Dec 14 2026: two tiers for now, "Private Client" (stored as 'client') and The Twelve.
-- 'collector' stays in the type, unused, for a possible in-between tier later.
-- Numbers belong to The Twelve only (1–12), so a new client can't infer how many clients there are.
update public.profiles set tier = 'client' where tier = 'collector';
update public.profiles set member_number = null where tier <> 'the_twelve';

alter table public.profiles
  add constraint profiles_number_twelve_only
  check (member_number is null or (tier = 'the_twelve' and member_number between 1 and 12));

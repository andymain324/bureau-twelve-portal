-- Wishlist queue position is Andy's: it records where the client stands in
-- Bureau Twelve's sourcing queue for that piece. Clients can add, edit and remove their own
-- wishes, but cannot set or change the queue position.
create or replace function public.guard_wishlist_write()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.queue_position := null;
    elsif new.queue_position is distinct from old.queue_position
       or new.client_id is distinct from old.client_id then
      raise exception 'Only Bureau Twelve can change the queue position';
    end if;
  end if;
  return new;
end $$;

create trigger wishlist_guard before insert or update on public.wishlist_items
  for each row execute function public.guard_wishlist_write();

-- The Twelve is capped at twelve members.
create or replace function public.enforce_twelve_cap()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.tier = 'the_twelve' and (tg_op = 'INSERT' or old.tier is distinct from 'the_twelve') then
    if (select count(*) from public.profiles where tier = 'the_twelve' and id <> new.id) >= 12 then
      raise exception 'The Twelve already has twelve members';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_twelve_cap before insert or update of tier on public.profiles
  for each row execute function public.enforce_twelve_cap();

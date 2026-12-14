-- =====================================================================
-- Wishlist photos (Andy, Dec 14 2026): one photo per wishlist piece,
-- added by the client (or Andy). Private bucket 'wishlist-photos',
-- path <client_id>/<wishlist_item_id>/<file>.
-- =====================================================================

alter table public.wishlist_items add column photo_path text;
-- The photo must sit in this item's own folder, so a client can never point
-- their wish at someone else's file.
alter table public.wishlist_items add constraint wishlist_photo_in_own_folder
  check (photo_path is null or photo_path like client_id::text || '/' || id::text || '/%');

insert into storage.buckets (id, name, public)
values ('wishlist-photos', 'wishlist-photos', false)
on conflict (id) do nothing;

create policy "wishlist photos: read own" on storage.objects for select to authenticated
  using (
    bucket_id = 'wishlist-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

create policy "wishlist photos: upload to own wish" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'wishlist-photos'
    and (
      public.is_admin()
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and exists (
          select 1 from public.wishlist_items i
          where i.id::text = (storage.foldername(name))[2] and i.client_id = auth.uid()
        )
      )
    )
  );

create policy "wishlist photos: delete own" on storage.objects for delete to authenticated
  using (
    bucket_id = 'wishlist-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

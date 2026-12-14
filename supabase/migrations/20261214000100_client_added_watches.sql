-- =====================================================================
-- Clients can add watches they bought elsewhere (Andy, Dec 14 2026).
--   * A client may ADD a watch to their own collection. It is marked
--     added_by_client = true (forced by a trigger, so it can't be faked).
--   * A client may EDIT or REMOVE only watches they added themselves.
--     Watches Andy recorded stay Andy's to change.
--   * A client may UPLOAD photos/documents to any of their own watches,
--     and remove only the files they uploaded. Andy's files stay.
--   * Valuations, serials and purchase prices remain Andy-only.
-- =====================================================================

alter table public.watches     add column added_by_client boolean not null default false;
alter table public.watch_files add column uploaded_by uuid references public.profiles (id) on delete set null;

-- ---------- watches ----------------------------------------------------
create or replace function public.guard_watch_write()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.client_id := auth.uid();
      new.added_by_client := true;
    elsif new.client_id is distinct from old.client_id
       or new.added_by_client is distinct from old.added_by_client then
      raise exception 'Only Bureau Twelve can move a watch or change who recorded it';
    end if;
  end if;
  return new;
end $$;

create trigger watches_guard before insert or update on public.watches
  for each row execute function public.guard_watch_write();

create policy "watches: client adds own" on public.watches for insert to authenticated
  with check (client_id = auth.uid() and added_by_client);
create policy "watches: client edits own additions" on public.watches for update to authenticated
  using (client_id = auth.uid() and added_by_client)
  with check (client_id = auth.uid() and added_by_client);
create policy "watches: client removes own additions" on public.watches for delete to authenticated
  using (client_id = auth.uid() and added_by_client);

-- ---------- watch_files ------------------------------------------------
create or replace function public.guard_watch_file_write()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    new.uploaded_by := auth.uid();
  elsif new.uploaded_by is null then
    new.uploaded_by := auth.uid();
  end if;
  return new;
end $$;

create trigger watch_files_guard before insert on public.watch_files
  for each row execute function public.guard_watch_file_write();

-- File must sit in the client's own folder for that watch: <client_id>/<watch_id>/<file>
create policy "watch_files: client adds to own watch" on public.watch_files for insert to authenticated
  with check (
    public.owns_watch(watch_id)
    and storage_path like auth.uid()::text || '/' || watch_id::text || '/%'
  );
create policy "watch_files: client removes own uploads" on public.watch_files for delete to authenticated
  using (public.owns_watch(watch_id) and uploaded_by = auth.uid());

-- ---------- storage (bucket watch-files only) ---------------------------
create policy "files: client uploads to own watch" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'watch-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.watches w
      where w.id::text = (storage.foldername(name))[2] and w.client_id = auth.uid()
    )
  );
create policy "files: client deletes own uploads" on storage.objects for delete to authenticated
  using (
    bucket_id = 'watch-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.watch_files f
      where f.storage_path = name and f.uploaded_by = auth.uid()
    )
  );

revoke execute on function public.guard_watch_write()      from public, anon, authenticated;
revoke execute on function public.guard_watch_file_write() from public, anon, authenticated;

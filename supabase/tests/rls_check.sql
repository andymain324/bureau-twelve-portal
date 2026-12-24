-- =====================================================================
-- Automated privacy check. Pretends to be each fictional client and
-- tries to see or change the other's data. Every attempt must fail.
-- Run in the Supabase SQL editor (after seed.sql). Everything is rolled
-- back at the end, so it changes nothing.
-- =====================================================================
begin;

create temp table results (check_name text, passed boolean) on commit drop;
grant all on results to authenticated;

create or replace function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  execute 'set local role authenticated';
end $$;

do $$
declare
  eleanor uuid := 'a1a1a1a1-0000-4000-8000-00000000e1e1';
  marcus  uuid := 'b2b2b2b2-0000-4000-8000-00000000a2a2';
  me uuid; other uuid; other_watch uuid; my_watch uuid; new_watch uuid; g uuid; my_wish uuid; other_wish uuid; owner uuid; n int; ok boolean; who text; sec text;
begin
  -- Marcus was emptied on the live project (Dec 24 2026): rows for this test only, rolled back with the rest
  if not exists (select 1 from public.watches where client_id = marcus and not added_by_client) then
    insert into public.watches (client_id, brand, model) values (marcus, 'Test', 'Watch') returning id into my_watch;
    insert into public.signals (watch_id, status) values (my_watch, 'keep');
    insert into public.valuations (watch_id, estimated_value, valued_on) values (my_watch, 100, current_date);
    insert into public.wishlist_items (client_id, brand, model) values (marcus, 'Test', 'Wish');
    insert into public.recommendations (client_id, description, why_note) values (marcus, 'Test', 'Test');
    insert into public.contact_requests (client_id, type, message) values (marcus, 'question', 'Test');
    insert into public.watch_private (watch_id, serial) values (my_watch, 'TEST');
  end if;
  foreach me in array array[eleanor, marcus] loop
    other := case when me = eleanor then marcus else eleanor end;
    who   := case when me = eleanor then 'Eleanor' else 'Marcus' end;
    reset role;
    select id into other_watch from public.watches where client_id = other limit 1;
    select id into my_watch    from public.watches where client_id = me and not added_by_client limit 1;
    -- a file Andy uploaded to this client's watch (for the "can't delete Andy's files" check)
    perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
    insert into public.watch_files (watch_id, kind, label, storage_path)
      values (my_watch, 'document', 'Andy file', me || '/' || my_watch || '/andy-test.pdf');
    -- AI estimates + cash offers (Dec 14 2026): one estimate on each side, my offer hidden, other's shown
    select value into sec from private.app_secrets where name = 'ingest';
    perform public.record_market_estimate(sec, my_watch, 100, 90, 110, 80, 70, 85, 'mine', 'trade mine', '[]', 'test');
    perform public.record_market_estimate(sec, other_watch, 200, 190, 210, 160, 150, 170, 'theirs', 'trade theirs', '[]', 'test');
    insert into public.cash_offers (watch_id, amount, show_to_client) values (my_watch, 50, false)
      on conflict (watch_id) do update set amount = 50, show_to_client = false;
    insert into public.cash_offers (watch_id, amount, show_to_client) values (other_watch, 60, true)
      on conflict (watch_id) do update set amount = 60, show_to_client = true;
    insert into public.watch_notes (watch_id, note) values (my_watch, 'mine'), (other_watch, 'theirs')
      on conflict (watch_id) do nothing;
    insert into public.admin_tasks (title, client_id) values ('Call ' || who, me);
    perform pg_temp.act_as(me);

    -- Sees own data
    select count(*) into n from public.watches;  insert into results values (who || ': sees only own watches', n > 0 and n = (select count(*) from public.watches where client_id = me));
    select count(*) into n from public.profiles; insert into results values (who || ': sees only own profile', n = 1);
    -- Cannot see the other client's anything
    select count(*) into n from public.watches         where client_id = other;  insert into results values (who || ': cannot see other watches', n = 0);
    select count(*) into n from public.valuations      where watch_id = other_watch; insert into results values (who || ': cannot see other valuations', n = 0);
    select count(*) into n from public.signals         where watch_id = other_watch; insert into results values (who || ': cannot see other signals', n = 0);
    select count(*) into n from public.wishlist_items  where client_id = other;  insert into results values (who || ': cannot see other wishlist', n = 0);
    select count(*) into n from public.recommendations where client_id = other;  insert into results values (who || ': cannot see other recommendations', n = 0);
    select count(*) into n from public.contact_requests where client_id = other; insert into results values (who || ': cannot see other contact requests', n = 0);
    -- Admin-only tables are invisible
    select count(*) into n from public.watch_private; insert into results values (who || ': cannot see serials/purchase prices', n = 0);
    select count(*) into n from public.client_notes;  insert into results values (who || ': cannot see Andy''s private notes', n = 0);
    -- Andy's task list (Dec 17 2026): invisible and untouchable, even a task linked to this client
    select count(*) into n from public.admin_tasks;   insert into results values (who || ': cannot see Andy''s tasks', n = 0);
    update public.admin_tasks set title = 'hacked' where client_id = me; get diagnostics n = row_count;
    insert into results values (who || ': cannot change Andy''s tasks', n = 0);
    delete from public.admin_tasks where client_id = me; get diagnostics n = row_count;
    insert into results values (who || ': cannot delete Andy''s tasks', n = 0);
    ok := false; begin insert into public.admin_tasks (title, client_id) values ('planted', me); exception when others then ok := true; end;
    insert into results values (who || ': cannot add a task', ok);
    -- Invitations + first-visit guide (Dec 24 2026)
    select count(*) into n from public.invitations; insert into results values (who || ': cannot see invitations', n = 0);
    ok := false; begin insert into public.invitations (client_id, token_hash) values (me, repeat('a', 64)); exception when others then ok := true; end;
    insert into results values (who || ': cannot create an invitation', ok);
    ok := false; begin perform public.invitation_claim(repeat('a', 64)); exception when insufficient_privilege then ok := true; end;
    insert into results values (who || ': cannot use invitation functions', ok);
    update public.profiles set welcomed_at = now() where id = me; get diagnostics n = row_count;
    insert into results values (who || ': CAN finish own welcome guide', n = 1);
    update public.profiles set welcomed_at = now() where id = other; get diagnostics n = row_count;
    insert into results values (who || ': cannot touch the other client''s guide', n = 0);
    -- Automatic tasks + last seen (Dec 17 2026)
    insert into public.contact_requests (type, message) values ('question', 'auto task test');
    select count(*) into n from public.admin_tasks; insert into results values (who || ': cannot see the task their request created', n = 0);
    reset role; select count(*) into n from public.admin_tasks where client_id = me and notes = 'auto task test'; perform pg_temp.act_as(me);
    insert into results values (who || ': request DOES create a task for Andy', n = 1);
    ok := false; begin update public.profiles set last_seen_at = '2000-01-01' where id = me; exception when others then ok := true; end;
    insert into results values (who || ': cannot fake own last seen', ok);
    reset role; update public.profiles set last_seen_at = null where id in (me, other); perform pg_temp.act_as(me);
    perform public.touch_last_seen();
    reset role; select count(*) into n from public.profiles where id = me and last_seen_at is not null; perform pg_temp.act_as(me);
    insert into results values (who || ': last seen records own visit', n = 1);
    reset role; select count(*) into n from public.profiles where id = other and last_seen_at is not null; perform pg_temp.act_as(me);
    insert into results values (who || ': last seen never touches other client', n = 0);
    -- Cannot change the other client's data
    update public.signals set status = 'keep' where watch_id = other_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot change other signal', n = 0);
    update public.wishlist_items set notes = 'hacked' where client_id = other; get diagnostics n = row_count;
    insert into results values (who || ': cannot change other wishlist', n = 0);
    delete from public.wishlist_items where client_id = other; get diagnostics n = row_count;
    insert into results values (who || ': cannot delete other wishlist', n = 0);
    -- Cannot plant rows on the other client
    ok := false; begin insert into public.wishlist_items (client_id, brand, model) values (other, 'X', 'Y'); exception when others then ok := true; end;
    insert into results values (who || ': cannot add to other wishlist', ok);
    ok := false; begin insert into public.contact_requests (client_id, type, message) values (other, 'question', 'x'); exception when others then ok := true; end;
    insert into results values (who || ': cannot file request as other client', ok);
    ok := false; begin insert into public.contact_requests (type, message, watch_id) values ('trade', 'x', other_watch); exception when others then ok := true; end;
    insert into results values (who || ': cannot reference other watch in request', ok);
    -- Cannot promote themselves or edit Andy's fields
    ok := false; begin update public.profiles set role = 'admin' where id = me; exception when others then ok := true; end;
    insert into results values (who || ': cannot make self admin', ok);
    ok := false; begin update public.profiles set tier = 'the_twelve', member_number = 1 where id = me; exception when others then ok := true; end;
    insert into results values (who || ': cannot change own tier', ok);
    ok := false; begin update public.profiles set archived_at = now() where id = me; exception when others then ok := true; end;
    insert into results values (who || ': cannot archive or un-archive own account', ok);
    ok := false; begin update public.watches set brand = 'X' where id = my_watch; get diagnostics n = row_count; ok := n = 0; exception when others then ok := true; end;
    insert into results values (who || ': cannot edit own watch details', ok);
    ok := false; begin update public.recommendations set why_note = 'x' where client_id = me; exception when others then ok := true; end;
    insert into results values (who || ': cannot edit Andy''s recommendation text', ok);
    ok := false; begin update public.wishlist_items set queue_position = 1 where client_id = me; exception when others then ok := true; end;
    insert into results values (who || ': cannot change own queue position', ok);
    -- Can do the things they should
    update public.signals set status = 'open_to_offers' where watch_id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': CAN change own signal', n = 1);
    insert into public.wishlist_items (client_id, brand, model) values (me, 'Test', 'Piece') returning id into my_wish; get diagnostics n = row_count;
    insert into results values (who || ': CAN add own wishlist item', n = 1);
    -- Wishlist photos (Dec 14 2026)
    reset role; select id into other_wish from public.wishlist_items where client_id = other limit 1; perform pg_temp.act_as(me);
    update public.wishlist_items set photo_path = me || '/' || my_wish || '/p.jpg' where id = my_wish; get diagnostics n = row_count;
    insert into results values (who || ': CAN set photo on own wish', n = 1);
    ok := false; begin update public.wishlist_items set photo_path = other || '/' || other_wish || '/p.jpg' where id = my_wish; exception when others then ok := true; end;
    insert into results values (who || ': cannot point own wish at other client photo', ok);
    ok := false; begin insert into storage.objects (bucket_id, name) values ('wishlist-photos', other || '/' || other_wish || '/planted.jpg'); exception when others then ok := true; end;
    insert into results values (who || ': cannot upload into other client wishlist folder', ok);
    ok := false; begin insert into storage.objects (bucket_id, name) values ('wishlist-photos', me || '/' || other_wish || '/planted.jpg'); exception when others then ok := true; end;
    insert into results values (who || ': cannot upload against other client wish', ok);
    select count(*) into n from storage.objects where bucket_id = 'wishlist-photos' and name like other || '/%'; insert into results values (who || ': cannot see other wishlist photos', n = 0);
    insert into public.contact_requests (type, message) values ('question', 'Test question'); get diagnostics n = row_count;
    insert into results values (who || ': CAN send a contact request', n = 1);
    update public.recommendations set response = 'interested' where client_id = me; get diagnostics n = row_count;
    insert into results values (who || ': CAN respond to own recommendation', n >= 1);
    -- Client-added watches (Dec 14 2026): own additions only
    insert into public.watches (client_id, brand, model) values (other, 'Planted', 'Watch') returning id, client_id into new_watch, owner;
    insert into results values (who || ': watch added for other client lands in own collection', owner = me);
    update public.watches set condition = 'edited' where id = new_watch; get diagnostics n = row_count;
    insert into results values (who || ': CAN edit a watch they added', n = 1);
    update public.watches set condition = 'hacked' where id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot edit a watch Andy recorded', n = 0);
    delete from public.watches where id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot remove a watch Andy recorded', n = 0);
    update public.watches set condition = 'hacked' where id = other_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot edit other client watch', n = 0);
    delete from public.watches where id = other_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot remove other client watch', n = 0);
    ok := false; begin update public.watches set added_by_client = true where id = my_watch; exception when others then ok := true; end;
    if not ok then select count(*) = 0 into ok from public.watches where id = my_watch and added_by_client; end if;
    insert into results values (who || ': cannot claim Andy''s watch as own addition', ok);
    ok := false; begin insert into public.watch_files (watch_id, kind, label, storage_path) values (other_watch, 'photo', 'x', other || '/' || other_watch || '/x.jpg'); exception when others then ok := true; end;
    insert into results values (who || ': cannot attach file to other watch', ok);
    ok := false; begin insert into public.watch_files (watch_id, kind, label, storage_path) values (my_watch, 'photo', 'x', other || '/' || my_watch || '/x.jpg'); exception when others then ok := true; end;
    insert into results values (who || ': cannot record file in other client folder', ok);
    insert into public.watch_files (watch_id, kind, label, storage_path) values (my_watch, 'photo', 'Mine', me || '/' || my_watch || '/mine.jpg'); get diagnostics n = row_count;
    insert into results values (who || ': CAN add a photo to own watch', n = 1);
    update public.watch_files set zoom = 2 where watch_id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot re-crop or repoint photos (Andy only)', n = 0);
    update public.watch_files set storage_path = other || '/' || other_watch || '/x.jpg' where watch_id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot repoint a file to another client''s folder', n = 0);
    delete from public.watch_files where storage_path = me || '/' || my_watch || '/andy-test.pdf'; get diagnostics n = row_count;
    insert into results values (who || ': cannot delete Andy''s files', n = 0);
    delete from public.watch_files where storage_path = me || '/' || my_watch || '/mine.jpg'; get diagnostics n = row_count;
    insert into results values (who || ': CAN delete own uploaded file', n = 1);
    ok := false; begin insert into storage.objects (bucket_id, name) values ('watch-files', other || '/' || other_watch || '/planted.jpg'); exception when others then ok := true; end;
    insert into results values (who || ': cannot upload into other client folder', ok);
    ok := false; begin insert into storage.objects (bucket_id, name) values ('watch-files', me || '/' || other_watch || '/planted.jpg'); exception when others then ok := true; end;
    insert into results values (who || ': cannot upload against other client watch', ok);
    delete from public.valuations where watch_id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot delete valuations', n = 0);
    -- Bureau Twelve Intelligence: retail visible to owner, trade never, writes only via server secret
    select count(*) into n from public.market_estimates where watch_id = my_watch; insert into results values (who || ': CAN see own retail estimate', n >= 1);
    select count(*) into n from public.market_estimates where watch_id = other_watch; insert into results values (who || ': cannot see other estimates', n = 0);
    select count(*) into n from public.market_estimates_trade; insert into results values (who || ': cannot see any trade estimate', n = 0);
    ok := false; begin insert into public.market_estimates (watch_id, retail_estimate) values (my_watch, 999999); exception when others then ok := true; end;
    insert into results values (who || ': cannot write own estimate', ok);
    update public.market_estimates set retail_estimate = 999999 where watch_id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot change own estimate', n = 0);
    ok := false; begin perform public.record_market_estimate('guess-guess-guess-guess-guess-guess', my_watch, 1,1,1,1,1,1,'x','x','[]','x'); exception when others then ok := true; end;
    insert into results values (who || ': cannot record estimate without server secret', ok);
    ok := false; begin perform * from public.estimate_queue('', 1, 5); exception when others then ok := true; end;
    insert into results values (who || ': cannot list watches via estimate queue', ok);
    ok := false; begin perform * from private.app_secrets; exception when others then ok := true; end;
    insert into results values (who || ': cannot read server secret', ok);
    select count(*) into n from public.cash_offers where watch_id = my_watch; insert into results values (who || ': cannot see own hidden cash offer', n = 0);
    select count(*) into n from public.cash_offers where watch_id = other_watch; insert into results values (who || ': cannot see other cash offer', n = 0);
    ok := false; begin insert into public.cash_offers (watch_id, amount, show_to_client) values (new_watch, 1, true); exception when others then ok := true; end;
    insert into results values (who || ': cannot create a cash offer', ok);
    ok := false; begin insert into public.ai_lookups (user_id, kind) values (other, 'reference'); exception when others then ok := true; end;
    insert into results values (who || ': cannot log lookups as other client', ok);
    -- Storage: files under the other client's folder are invisible
    select count(*) into n from storage.objects where name like other || '/%'; insert into results values (who || ': cannot see other files', n = 0);
    -- Andy's notes under estimates (Dec 14 2026)
    select count(*) into n from public.watch_notes where watch_id = my_watch; insert into results values (who || ': CAN see Andy''s note on own watch', n = 1);
    select count(*) into n from public.watch_notes where watch_id = other_watch; insert into results values (who || ': cannot see Andy''s note on other watch', n = 0);
    update public.watch_notes set note = 'hacked' where watch_id = my_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot change Andy''s note', n = 0);
    ok := false; begin insert into public.watch_notes (watch_id, note) values (new_watch, 'self-praise'); exception when others then ok := true; end;
    insert into results values (who || ': cannot write a note on own added watch', ok);
    update public.cash_offers set expires_on = '2099-01-01' where watch_id = other_watch; get diagnostics n = row_count;
    insert into results values (who || ': cannot extend a cash offer', n = 0);
    -- Milestones + the Grail (Dec 24 2026)
    reset role;
    delete from public.milestones where client_id in (me, other);
    insert into public.milestones (client_id, kind, threshold) values (me, 'value', 5000000), (other, 'value', 5000000);
    delete from public.grails where client_id in (me, other);
    insert into public.grails (client_id, brand, model, andy_note) values (other, 'Theirs', 'Grail', 'private');
    perform pg_temp.act_as(me);
    select count(*) into n from public.milestones; insert into results values (who || ': sees only own milestones', n = 1);
    ok := false; begin insert into public.milestones (client_id, kind, threshold) values (me, 'value', 1000000); exception when others then ok := true; end;
    insert into results values (who || ': cannot award self a milestone', ok);
    delete from public.milestones where client_id in (me, other); get diagnostics n = row_count;
    insert into results values (who || ': cannot delete milestones', n = 0);
    perform public.mark_milestones_seen((select array_agg(id) from public.milestones));
    select count(*) into n from public.milestones where seen_at is not null; insert into results values (who || ': CAN mark own milestone as seen', n = 1);
    reset role; select id into g from public.milestones where client_id = other; perform pg_temp.act_as(me);
    perform public.mark_milestones_seen(array[g]);
    reset role; select count(*) into n from public.milestones where id = g and seen_at is not null; perform pg_temp.act_as(me);
    insert into results values (who || ': cannot mark other client''s milestone', n = 0);
    select count(*) into n from public.grails; insert into results values (who || ': cannot see other client''s Grail', n = 0);
    insert into public.grails (client_id, brand, model, status, andy_note, found_on) values (other, 'My', 'Grail', 'found', 'fake note', current_date) returning id into g;
    select count(*) into n from public.grails where id = g and client_id = me and status = 'sought' and andy_note is null and found_on is null;
    insert into results values (who || ': CAN name own Grail, without setting Andy''s fields', n = 1);
    ok := false; begin insert into public.grails (brand, model) values ('Second', 'Grail'); exception when others then ok := true; end;
    insert into results values (who || ': cannot have two open Grails', ok);
    ok := false; begin update public.grails set status = 'found', found_on = current_date where id = g; exception when others then ok := true; end;
    insert into results values (who || ': cannot mark own Grail as found', ok);
    ok := false; begin update public.grails set andy_note = 'fake' where id = g; exception when others then ok := true; end;
    insert into results values (who || ': cannot write Andy''s note on the Grail', ok);
    ok := false; begin update public.grails set wishlist_item_id = other_wish where id = g; exception when others then ok := true; end;
    insert into results values (who || ': cannot link Grail to other client''s wish', ok);
    update public.grails set model = 'Other Grail', wishlist_item_id = my_wish where id = g; get diagnostics n = row_count;
    insert into results values (who || ': CAN change Grail while it is sought', n = 1);
    update public.grails set model = 'hacked' where client_id = other; get diagnostics n = row_count;
    insert into results values (who || ': cannot change other client''s Grail', n = 0);
    reset role; update public.grails set status = 'trail' where id = g; perform pg_temp.act_as(me);
    update public.grails set model = 'Third Grail' where id = g; get diagnostics n = row_count;
    insert into results values (who || ': cannot change Grail once on the trail', n = 0);
    delete from public.grails where id = g; get diagnostics n = row_count;
    insert into results values (who || ': cannot delete a Grail', n = 0);
    ok := false; begin update public.watches set complications = array['tourbillon'] where id = new_watch; exception when others then ok := true; end;
    insert into results values (who || ': cannot award self a distinction', ok);
  end loop;
  reset role;
  -- Two-step sign-in (Dec 17 2026): once Eleanor turns it on, a password-only session (aal1) sees nothing
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
    values (gen_random_uuid(), eleanor, 'test', 'totp', 'verified', now(), now(), 'x');
  perform pg_temp.act_as(eleanor);
  select count(*) into n from public.watches; insert into results values ('Eleanor two-step: password-only session sees no watches', n = 0);
  select count(*) into n from public.profiles; insert into results values ('Eleanor two-step: password-only session sees no profile', n = 0);
  select count(*) into n from storage.objects; insert into results values ('Eleanor two-step: password-only session sees no files', n = 0);
  select (select count(*) from public.grails) + (select count(*) from public.milestones) into n; insert into results values ('Eleanor two-step: password-only session sees no Grail or milestones', n = 0);
  ok := false; begin insert into public.contact_requests (type, message) values ('question', 'aal1'); exception when others then ok := true; end;
  insert into results values ('Eleanor two-step: password-only session cannot write', ok);
  perform set_config('request.jwt.claims', json_build_object('sub', eleanor, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n from public.watches; insert into results values ('Eleanor two-step: after the code, CAN see own watches', n > 0);
  perform pg_temp.act_as(marcus);
  select count(*) into n from public.watches; insert into results values ('Marcus (no two-step): unaffected', n > 0);
  reset role;
  -- Logged-out visitors see nothing
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  ok := false; begin perform count(*) from public.watches; exception when others then ok := true; end;
  reset role;
  insert into results values ('logged-out visitor: cannot read watches', ok);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  ok := false; begin perform * from public.estimate_queue('', 1, 5); exception when others then ok := true; end;
  reset role;
  insert into results values ('logged-out visitor: cannot use estimate queue without secret', ok);
  -- Andy's own values (Dec 24 2026): the automatic refresh must never replace one
  select value into sec from private.app_secrets where name = 'ingest';
  delete from public.market_estimates where watch_id = my_watch;
  insert into public.market_estimates (watch_id, retail_estimate, retail_low, retail_high, by_andy, created_at) values (my_watch, 100, 90, 110, false, now() - interval '90 days');
  select count(*) into n from public.estimate_queue(sec, 30, 50) q where q.watch_id = my_watch; insert into results values ('estimates: an old automatic value is refreshed', n = 1);
  insert into public.market_estimates (watch_id, retail_estimate, retail_low, retail_high, by_andy, created_at) values (my_watch, 100, 90, 110, true, now() - interval '60 days');
  select count(*) into n from public.estimate_queue(sec, 30, 50) q where q.watch_id = my_watch; insert into results values ('estimates: a value Andy set is left alone', n = 0);
  -- Milestones (Dec 24 2026): follow the total, heal while unseen, stay once seen
  delete from public.milestones where client_id = marcus;
  insert into public.market_estimates (watch_id, retail_low, retail_high, by_andy, created_at) values (my_watch, 900000, 1300000, true, now() + interval '1 minute');
  select count(*) into n from public.milestones where client_id = marcus and kind = 'value' and threshold = 1000000; insert into results values ('milestones: reached when the value is', n = 1);
  insert into public.market_estimates (watch_id, retail_low, retail_high, by_andy, created_at) values (my_watch, 90000, 130000, true, now() + interval '2 minutes');
  select count(*) into n from public.milestones where client_id = marcus and kind = 'value' and threshold = 1000000; insert into results values ('milestones: an unseen one goes when the value is corrected', n = 0);
  update public.milestones set seen_at = now() where client_id = marcus;
  insert into public.market_estimates (watch_id, retail_low, retail_high, by_andy, created_at) values (my_watch, 9, 13, true, now() + interval '3 minutes');
  select count(*) into n from public.milestones where client_id = marcus and kind = 'value' and threshold = 100000; insert into results values ('milestones: a seen one stays when the market dips', n = 1);
  -- Invitations (Dec 24 2026): one week, single use, never for someone who already has a login
  update auth.users set email_confirmed_at = null where id = marcus;
  perform public.invitation_issue(marcus, repeat('1', 64), false);
  select state into who from public.invitation_status(repeat('1', 64)); insert into results values ('invitation: valid when sent', who = 'valid');
  select count(*) into n from public.invitations where token_hash = repeat('1', 64) and expires_at between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour';
  insert into results values ('invitation: lasts one week', n = 1);
  update public.invitations set expires_at = now() - interval '1 minute' where token_hash = repeat('1', 64);
  select state into who from public.invitation_status(repeat('1', 64)); insert into results values ('invitation: expires', who = 'expired');
  insert into results values ('invitation: expired link cannot be used', public.invitation_claim(repeat('1', 64)) is null);
  perform public.invitation_issue(marcus, repeat('2', 64), true);
  insert into results values ('invitation: fresh link works', public.invitation_claim(repeat('2', 64)) = marcus);
  insert into results values ('invitation: works only once', public.invitation_claim(repeat('2', 64)) is null);
  perform public.invitation_issue(marcus, repeat('3', 64), false);
  update auth.users set email_confirmed_at = now() where id = marcus;
  insert into results values ('invitation: cannot reset an existing login', public.invitation_claim(repeat('3', 64)) is null);
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  ok := false; begin perform * from public.invitation_status(repeat('1', 64)); exception when insufficient_privilege then ok := true; end;
  reset role;
  insert into results values ('logged-out visitor: cannot use invitation functions', ok);
  reset role;
end $$;

select case when bool_and(passed) then 'ALL ' || count(*) || ' CHECKS PASSED'
            else 'FAILED: ' || string_agg(check_name, '; ') filter (where not passed) end as privacy_test
from results;
rollback;

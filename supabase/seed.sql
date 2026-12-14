-- =====================================================================
-- SAMPLE DATA: two FICTIONAL clients for testing. No real client data.
--
--   Eleanor Ashby  eleanor.test@bureautwelve.test   (The Twelve)
--   Marcus Hale    marcus.test@bureautwelve.test    (Collector)
--   Password for both test logins: Fictional-Client-2026
--
-- Delete these two test accounts before inviting real clients
-- (Supabase dashboard > Authentication > Users > delete).
-- Safe to run more than once: it removes and recreates the two test clients.
-- =====================================================================

delete from auth.users where email in ('eleanor.test@bureautwelve.test', 'marcus.test@bureautwelve.test');

do $$
declare
  eleanor uuid := 'a1a1a1a1-0000-4000-8000-00000000e1e1';
  marcus  uuid := 'b2b2b2b2-0000-4000-8000-00000000a2a2';
  u record;
  w uuid;
begin
  for u in select * from (values
      (eleanor, 'eleanor.test@bureautwelve.test', 'Eleanor Ashby'),
      (marcus,  'marcus.test@bureautwelve.test',  'Marcus Hale')) as t(id, email, name)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('Fictional-Client-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.name),
      now(), now(), '', '', '', '');
    insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id::text, u.id,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now());
  end loop;

  -- Profiles (created automatically by the sign-up trigger; fill in the details)
  update public.profiles set phone = '+44 7700 900111', tier = 'the_twelve', member_number = 7,
    member_since = '2019-04-02',
    preferences = 'Prefers time-only dress watches and independent makers. Wears 36–39 mm. No bracelets.'
    where id = eleanor;
  update public.profiles set phone = '+1 212 555 0148', tier = 'collector', member_number = 41,
    member_since = '2022-09-15',
    preferences = 'Sports and tool watches. Interested in neo-vintage. Wrist ~7 in.'
    where id = marcus;

  insert into public.client_notes (client_id, notes) values
    (eleanor, 'Collects quietly. Birthday in May. Responds best to a call, never a mass email.'),
    (marcus,  'Building toward a Daytona. Will trade up rather than buy outright.');

  -- ---------- Eleanor's collection ----------
  insert into public.watches (client_id, brand, model, reference, year, purchase_date, condition)
    values (eleanor, 'Patek Philippe', 'Calatrava', '5196G', 2016, '2019-04-02', 'Excellent, light wear on clasp')
    returning id into w;
  insert into public.watch_private values (w, 'PP-5196-xxxx-0141', 24500, now());
  insert into public.signals (watch_id, status) values (w, 'keep');
  insert into public.valuations (watch_id, estimated_value, valued_on, note) values
    (w, 23800, '2024-12-01', 'Steady demand for white-gold Calatrava.'),
    (w, 25200, '2025-12-01', 'Up on strong auction results.'),
    (w, 26900, '2026-12-01', 'Full set adds a premium.');

  insert into public.watches (client_id, brand, model, reference, year, purchase_date, condition)
    values (eleanor, 'A. Lange & Söhne', 'Saxonia Thin', '211.026', 2020, '2021-06-18', 'Unworn, stickers removed')
    returning id into w;
  insert into public.watch_private values (w, 'ALS-211-xxxx-7730', 17200, now());
  insert into public.signals (watch_id, status) values (w, 'open_to_offers');
  insert into public.valuations (watch_id, estimated_value, valued_on, note) values
    (w, 16100, '2025-06-01', null),
    (w, 16800, '2026-10-15', 'Market for Lange dress pieces recovering.');

  insert into public.watches (client_id, brand, model, reference, year, purchase_date, condition)
    values (eleanor, 'Cartier', 'Tank Louis Cartier', 'WGTA0011', 2022, '2023-02-10', 'Very good')
    returning id into w;
  insert into public.watch_private values (w, 'CA-WGTA-xxxx-2219', 11900, now());
  insert into public.signals (watch_id, status) values (w, 'keep');
  insert into public.valuations (watch_id, estimated_value, valued_on, note) values
    (w, 12400, '2026-11-20', 'Gold Tanks remain in demand.');

  insert into public.wishlist_items (client_id, brand, model, reference, notes, target_budget, priority, queue_position) values
    (eleanor, 'F.P. Journe', 'Chronomètre Bleu', 'CB', 'Tantalum case, 39 mm. Would wait for the right one.', 70000, 1, 1),
    (eleanor, 'Jaeger-LeCoultre', 'Reverso Tribute Small Seconds', 'Q713846J', 'Burgundy dial if possible.', 11000, 2, 3);

  insert into public.recommendations (client_id, description, price, why_note) values
    (eleanor, 'Vacheron Constantin Patrimony 81180, 40 mm, rose gold, full set 2021', 27500,
     'Eleanor, this is the quietest dress watch I have seen this year. Thin, time-only, and the rose gold sits beautifully beside your Calatrava without repeating it.');
  insert into public.recommendations (client_id, description, price, why_note, response, responded_at) values
    (eleanor, 'Breguet Classique 5177, white gold, enamel dial', 19800,
     'The grand feu enamel dial is exactly the kind of craft you gravitate to.', 'pass', now() - interval '20 days');

  insert into public.contact_requests (client_id, type, message, status) values
    (eleanor, 'question', 'Could you look into a strap change for the Saxonia? Something in a dark brown.', 'new');

  -- ---------- Marcus's collection ----------
  insert into public.watches (client_id, brand, model, reference, year, purchase_date, condition)
    values (marcus, 'Rolex', 'Submariner Date', '126610LN', 2021, '2022-09-15', 'Good, light desk-diving marks')
    returning id into w;
  insert into public.watch_private values (w, 'RX-1266-xxxx-5521', 13500, now());
  insert into public.signals (watch_id, status) values (w, 'would_trade');
  insert into public.valuations (watch_id, estimated_value, valued_on, note) values
    (w, 13900, '2025-03-01', null),
    (w, 13200, '2026-09-01', 'Secondary prices for modern Subs have softened.');

  insert into public.watches (client_id, brand, model, reference, year, purchase_date, condition)
    values (marcus, 'Omega', 'Speedmaster Professional', '310.30.42.50.01.002', 2023, '2023-07-01', 'Excellent')
    returning id into w;
  insert into public.watch_private values (w, 'OM-3103-xxxx-9908', 7100, now());
  insert into public.signals (watch_id, status) values (w, 'keep');
  insert into public.valuations (watch_id, estimated_value, valued_on, note) values
    (w, 6400, '2026-09-01', 'Sapphire sandwich, full set.');

  insert into public.watches (client_id, brand, model, reference, year, purchase_date, condition)
    values (marcus, 'Tudor', 'Black Bay 58', 'M79030N', 2020, '2022-11-30', 'Very good')
    returning id into w;
  insert into public.watch_private values (w, 'TU-7903-xxxx-1184', 3600, now());
  insert into public.signals (watch_id, status) values (w, 'open_to_offers');
  insert into public.valuations (watch_id, estimated_value, valued_on, note) values
    (w, 3300, '2026-09-01', null);

  insert into public.wishlist_items (client_id, brand, model, reference, notes, target_budget, priority, queue_position) values
    (marcus, 'Rolex', 'Cosmograph Daytona', '126500LN', 'White dial. Open to trading the Submariner toward it.', 32000, 1, 2),
    (marcus, 'Grand Seiko', 'Spring Drive GMT', 'SBGE201', null, 6500, 3, 5);

  insert into public.recommendations (client_id, description, price, why_note) values
    (marcus, 'Rolex Explorer II 226570, polar dial, 2022 full set', 11400,
     'Marcus, you have the diver and the chronograph. This rounds out the trio with a proper travel watch, and it is a strong step on the way to the Daytona.');

  insert into public.contact_requests (client_id, type, message, watch_id, status)
    select marcus, 'trade', 'Would the Submariner plus cash get me close to a Daytona?', id, 'in_progress'
    from public.watches where client_id = marcus and model = 'Submariner Date';
end $$;

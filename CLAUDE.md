# Bureau Twelve Timepieces — Client Portal

@AGENTS.md

This file is the project's memory. Keep it current as we build.

## Who this is for
- **Owner / admin:** Andy, the dealer. Not a developer. Explain in plain language, ask for one thing at a time
  (accounts, keys, decisions), and **never make a destructive change without asking**.
- **Clients:** collectors of Bureau Twelve. Many of them.

## Product vision
A private, quiet-luxury records and curation tool. It should feel like a private members' club, not a tech app.
It is **not** a shop or a chat app: no payments, no messaging/chat, no public pages. Clients still text Andy
directly; the portal holds their collection records, valuations, wishlist, and Andy's curated recommendations.

## Design (brand restyle, Dec 14 2026, from Andy's logo files)
- Brand: Bureau Twelve, "Luxury Timepieces". Public site bureautwelve.com is built on **Showit** (black/cream/champagne);
  client portal will live at **`clients.bureautwelve.com`** (Andy approved Dec 14 2026; domain registered at **GoDaddy**; CNAME to Vercel, **live Dec 14 2026**, SSL valid) linked from a button in the Showit menu.
- Logo files (from Andy) in `public/brand/`: `logo-light.png` (for green/dark backgrounds), `logo-dark.png` (for cream),
  `dial.png` (dial mark alone: top bar + photo placeholder). Browser icon `src/app/icon.png` = round stacked logo.
- Palette in `src/app/globals.css`: deep green (`forest-*`) is the bold accent (top bar, login, main buttons, photo
  panels); warm cream (`cream-*`) page background; champagne/rose gold from the logo (`brass-300..700`, names kept);
  near-black `ink` for headings.
- Type: **Libre Baskerville** headings (the logo's wordmark font); **Inter** body (the logo's tagline font).
  Small spaced uppercase labels use `.eyebrow`. Hairline gold rules (`.hairline`).
- Generous whitespace, no clutter, no bright UI colours, no icons for decoration.
- **Design rules (Andy's polish review, Dec 14 2026). Every screen follows these:**
  - Palette stays deep green / warm cream / brass; serif headlines; small tracked uppercase labels (`.eyebrow`).
  - **Header is whisper-thin** (`src/components/SiteHeader.tsx`, shared by client + admin): ~56–64px, small wordmark
    (`public/brand/wordmark-*.png`, cropped from Andy's logo art, never rebuilt in type), inline nav, name + sign out.
    Logo links home. Reclaim the screen for content.
  - **Photos:** every watch photo is shown through `WatchFrame` (`src/components/WatchFrame.tsx`): fixed aspect ratio
    (default 4:5), warm cream matte, cropped to fill, optional crop focus/zoom. Never a bare image, never a stark white
    rectangle. Empty slot = small, subtle dial motif on green; it must not dominate the card. Where clients add photos,
    show the quiet guidance: "Natural light, plain surface, straight on — we'll take care of the rest."
  - **Valuation language:** two distinct numbers, not competing valuations. (1) "Bureau Twelve Market Estimate": a
    RETAIL market estimate shown as a range, with date, liquidity (Liquid / Steady / Slow), 2–3 line market note,
    optional "Andy's note", and small print "Automated estimate from public market data, refreshed monthly.
    Indicative only — not an offer." (2) "Andy's Cash Offer": admin-entered, with expiry, framed "Paid immediately —
    no fees, no waiting."; if none, offer a "Request Andy's cash offer" action. Collection total = sum of market
    estimate midpoints, labelled as estimated, with its basis stated (e.g. "for 2 of your 3 pieces").
  - **No truncated text** (wrap instead), **no "—" placeholders** (say "Estimate to come" etc., or hide the field).
  - Forms: hairline inputs, tracked labels, custom radios/selects; no default browser controls; placeholders must fit.
  - Work in small steps; show Andy each screen (screenshots in /mnt/project-files/polish/).
- **No em dashes (—) in client-facing copy** (Andy, Dec 14: reads as AI-written). Use colons, commas or full stops.
- **Voice (Andy, Dec 24 2026): the portal speaks as "we" / Bureau Twelve, not "Andy"** (the team will grow; never promise that something goes
  "only to Andy"). Avoid "I" / "me" for the dealer: buttons use "my" for the client. The nav item is "Concierge", the offer is "Bureau Twelve Cash
  Offer". Andy's name stays only on what he personally writes or decides: the note on a recommendation, notes on an offer or estimate,
  "Valued personally by Andy", and the invitation email's signature. Admin screens are unaffected.
- **Wording (Andy, Dec 14 2026): say "client", never "member"** (login reads "Private Client Suite", Andy Dec 14; the portal is called the Private Client Suite in all client-facing text). A more exclusive
  "private client" layer for The Twelve is a future idea Andy is still shaping; don't build it until Andy defines it.

## Stack
- Next.js 16 (App Router) + TypeScript + Tailwind CSS v4. Note: in Next 16 `middleware.ts` is called `src/proxy.ts`.
  `cacheComponents` is deliberately **off**: every page is private and per-person, rendered fresh per request.
- Supabase: auth (email + password), Postgres with row-level security, private Storage buckets.
- Deploy target: Vercel. Secrets only in environment variables (see `.env.example`). Nothing secret in code.
  The app only uses the **publishable** key; the service-role/secret key is never used by the app.

## Roles & security (critical)
- `profiles.role` is `admin` (Andy) or `client`. New logins are always created as `client`; only SQL/admin can promote.
- **RLS is enabled on every table.** Clients can only read/change rows that belong to them; admin can do everything.
  Helper functions: `is_admin()`, `owns_watch(watch_id)` (SECURITY DEFINER, fixed search_path).
- Admin-only fields live in **separate admin-only tables** so they can never leak through a query:
  `watch_private` (serial, purchase_price) and `client_notes` (Andy's private notes about a client).
- Guard triggers stop clients editing fields that aren't theirs: role/tier/member number/email on `profiles`;
  everything except `response` on `recommendations`; `status` and other clients' watches on `contact_requests`.
- **Client-added watches (Dec 14 2026, migration `20261214000100_client_added_watches.sql`):** clients may add
  watches bought elsewhere (`watches.added_by_client`, forced true by trigger `guard_watch_write`), and edit/remove
  only those. Watches Andy recorded stay admin-only. Clients may upload photos/documents to any of their own watches
  (`watch_files.uploaded_by`, set by trigger) and remove only their own uploads; Andy's files stay. Adding a watch
  also files a contact request so Andy sees it and adds a valuation. Valuations/serials/prices stay admin-only.
- Files: private buckets `watch-files` (`<client_id>/<watch_id>/<file>`) and `recommendation-photos`
  (`<client_id>/<file>`). Storage policy: first folder must equal the viewer's user id (or admin). Pages hand out
  1-hour signed URLs.
- Anonymous visitors have no table access; `src/proxy.ts` redirects logged-out users to `/login`.
- **Automated privacy test:** `supabase/tests/rls_check.sql` acts as each fictional client and tries to read/change
  the other's data (214 checks). Must print `ALL ... CHECKS PASSED`. Re-run after every schema change.
- Two-client login test passed Dec 13 2026 (Phase 1 sign-off). Delete the fictional clients before real ones go in.

## Data model
Built in Phase 1 (`supabase/migrations/20261213000100_phase1_schema.sql`):
- `profiles` (id = auth user) — full_name, email, phone, preferences, role, tier, member_number, member_since.
  **Tiers (Andy, Dec 14 2026, migration `20261214000700_tiers_twelve_numbers.sql`):** shown as "Client tier":
  **Private Client** (stored `client`) and **The Twelve**; `collector` kept in the type but unused (maybe an in-between
  tier later). Only The Twelve carry a number, 1–12 (check constraint `profiles_number_twelve_only`; shown "No. 7" via
  `twelveNumber()`); Private Clients never see a number, so nobody can infer how many clients there are.
  Admin `TierFields` shows the number picker (free numbers only) only for The Twelve. `client_notes` — admin-only notes.
- `watches` — client_id, brand, model, reference, year, purchase_date, condition, includes, added_by_client. `watch_private` — serial, purchase_price (admin-only).
  Condition uses Andy's dropdown (New / Unworn, Excellent, Very Good, Good, Fair, Poor; older free text kept);
  `includes` is one of Complete Original Set / Box & Papers / Papers Only / Box Only / Naked / Watch Only (DB check).
  Options live in `src/lib/watch-options.ts`.
- `valuations` — watch_id, estimated_value, valued_on, note (many per watch, dated).
- `signals` — one per watch (PK watch_id): keep / open_to_offers / would_trade; set by the client; private.
- `watch_files` — watch_id, kind (photo/document), label, storage_path, uploaded_by, focus_x/focus_y (crop centre %,
  default 50) and zoom (1–3) (Dec 14, migration `20261214000600_photo_crop.sql`). Only Andy can change them (no client
  update policy): admin `PhotoCropper` (drag to move crop, zoom, replace photo); `photoCrop()` feeds `WatchFrame`.
- `wishlist_items` — client_id, brand, model, reference, notes, target_budget, priority (1 high–3 low), queue_position,
  photo_path (Dec 14: one photo per wish, private bucket `wishlist-photos` at `<client_id>/<item_id>/<file>`; check
  constraint keeps it in the item's own folder; client or Andy can add/change/remove; `WishPhoto` component).
- `recommendations` — client_id, description, price, photo_path, why_note, response (interested/pass), responded_at.
- `contact_requests` — client_id, type (question/cash_offer/trade/inventory_interest), message, optional watch_id, status (new/in_progress/closed).
- `admin_tasks` (Dec 17 2026, migration `20261217000100_admin_tasks.sql`) — Andy's private to-do list: title, notes,
  due_on, optional client_id (on delete set null), done_at; plus (Andy, Dec 17, migration `20261217000200_task_buckets_priority.sql`)
  `bucket` ('client' = sourcing/deals, 'general' = running the business) and `priority` (1 high, 2 medium, 3 low; changeable
  any time with the one-click toggle on each task). Admin-only RLS (clients never see one, even if linked to them).
  Screen `/admin/tasks` ("Tasks" in the admin nav): two panels, Client tasks and General tasks (`TaskList`), open tasks sorted
  by priority then due date; the edit form can move a task between lists. Linked tasks also show in a "Your tasks" panel
  on that client's admin page; the `/admin` header shows open/due counts. Overdue/due today use the UTC date.

**Dec 17 2026 improvements (Andy approved the list; migrations `20261217100100_activity_and_auto_tasks.sql`,
`20261217100200_two_step_signin.sql`, `20261217100300_email_updates.sql`):**
- `profiles.last_seen_at` ("Last seen" on `/admin` and the client page). Written only by `touch_last_seen()`, called from
  `src/proxy.ts` at most every 10 minutes per browser (cookie `b12_seen`); clients can't set it (guard trigger). Shown in brass
  after 60+ days.
- Automatic tasks: a new contact request creates a Client task (trigger `task_from_request`, `admin_tasks.request_id`; cash
  offer/trade = high priority, due in 2 days); closing the request ticks it off. "Interested" on a recommendation creates a
  high-priority task (`task_from_interest`).
- Value over time: `MarketEstimateBlock` gets `history` → sparkline of estimate midpoints + "Up 6% since March 2026".
- Collection Schedule PDF (`src/lib/schedule-pdf.ts`, pdf-lib + sharp, fonts/logo in `src/assets/`, traced via
  `outputFileTracingIncludes`): client `/collection/schedule` (no serials); Andy `/admin/clients/[id]/schedule` (+`?serials=1`).
  States clearly it is not a formal appraisal.
- **Two-step sign-in** (optional TOTP, Account page `TwoStepPanel`; `/auth/verify` after the password). Enforced in the
  DATABASE: RESTRICTIVE policy "two-step sign-in" using `public.mfa_ok()` on every public table + storage.objects, so a
  password-only (aal1) session of someone with a verified factor sees nothing. **Every new public table must get this policy**
  (see the migration header). TOTP must be enabled in Supabase Auth → Multi-Factor (on by default for hosted projects).
- Email notes (`src/lib/notify.ts`, Resend REST API, env `RESEND_API_KEY`): when Andy adds a recommendation or makes a cash
  offer visible/changes its amount, with a "notify" checkbox (default on). Emails never contain prices or details.
  Clients can turn them off (`profiles.email_updates`, Account page). No key = no emails, nothing else changes.
- Add to Home Screen: `src/app/manifest.ts` (public in the proxy), icons in `public/app-icons/`, `appleWebApp` metadata.
- `WatchFrame` photos that fail to load fall back to the dial motif (`FrameImage`). Em dashes removed from client copy.
- Privacy test now 158 checks. Local dev: `supabase start` works in the cloud sandbox (start dockerd with sudo first).
**Available Now (Dec 17 2026, Andy):** client screen `/available` (+ `/available/[id]` detail) showing Andy's live
inventory straight from **Watchtrack**, so stock is never entered twice. Watchtrack has no official API; `src/lib/inventory.ts`
reads the same public feed behind Andy's public page (`watchtrack.com/api/getliveinventoryinfo?handle=` then POST
`retrieveliveinventorydata` with storeId/page), cached 5 min (`unstable_cache`, tag `inventory`). Only fields Andy ticked
for his public page are shown (no costs/owners). If the feed fails, the page says it is being refreshed. "I'm interested"
files an `inventory_interest` contact request (message built server-side from the feed). No database change.
Grid / List switch (Andy, Dec 17), same `ViewToggle` as My Collection; grid is the default, choice kept in cookie `available_view`.
Andy decided Dec 17: same stock for every client, no Twelve first look for now (his public page already shows every
piece); revisit if he starts holding pieces back from the public page. Photos load from watchtrackstorage.blob.core.windows.net and cdn2.chrono24.com.

**Launch readiness (Andy, Dec 24 2026; launch planned about Dec 31; migration `20261224000100_invitations_and_welcome.sql`):**
- **Clients load their own watches**; Andy does it only for those who ask ("Or have Andy set it up for you" files a request).
- **One-week invitations.** Supabase links last 24h at most, so the portal has its own: table `invitations` (SHA-256 of a
  random key, `expires_at` = 7 days, admin-read only) and Edge Function `client-invitations` (verify_jwt off; actions
  send = admin only, check, accept, renew). The invite email template links to `{{ .RedirectTo }}` =
  `/auth/invitation?k=<key>`; opening the page uses nothing up (email scanners), choosing a password does. Expired →
  "Request a new invitation" emails a fresh link to the address on file only (1 per 2 min, 5 a day). An invitation can never
  change the password of someone who already has a login. `invite-client` is the old function, unused after this goes live.
  The reset email links to `/auth/welcome?token_hash=…&type=recovery`, used only when the form is sent.
  **Both templates in `supabase/email-templates/` must be pasted into Supabase when this goes live.**
- **First-visit guide** (`WelcomeGuide`, on Home while `profiles.welcomed_at` is null; `/?tour=1` replays it from Account):
  six steps on a dial that reaches twelve, ending on "Add my first watch" (`/collection?add=1`).
- Empty Home shows "Let's begin your collection"; Home has an "Available now" strip from Watchtrack (`AvailableStrip`).
- `OwnWatchForm` takes the watch and up to 6 photos in one step. Client/Andy photo uploads go through `preparePhoto()`
  (resized to 2400px JPEG, location data removed).
- Below 1280px the header has one "Menu" button (`MobileMenu`, full screen). Smallest text is 0.7rem; no faint text on green.
- `alertAndy()` emails Andy (who + what kind, no details) on every request, added watch or "Interested". Needs
  `RESEND_API_KEY` and `ANDY_EMAIL` in Vercel; `ANDY_EMAIL` is also the reply-to on client emails.
- Clients no longer see the estimate's source links (they led to other dealers); Andy still does. Estimates themselves are
  unchanged: Andy is considering a WatchCharts feed instead.
- **Beta first (Andy, Dec 24):** 5 to 10 clients who already know about it and want to help refine the suite.
- **Values (Andy, Dec 24 2026; migration `20261224000200_andy_values.sql`):** WatchCharts waits; Andy manages values himself while
  it's small. `/admin/values` ("Values" in the nav) lists watches needing a value first, then the rest, each with a From/To form
  (`ValueForm` → `setMarketValue`), also on the client page. Saved as a `market_estimates` row with `by_andy = true`, which the client
  sees ("Valued personally by Andy") and which counts in their total. The monthly refresh and "Refresh all" skip those watches;
  "Go back to automatic" replaces it. New client watches still get an automatic starting figure. `estimateHistory` never compares
  Andy's figures with automatic ones. Admin totals now equal what clients see (`estimatedTotal`); `valuations` stays private and
  counts nowhere.
- Privacy test then 178 checks (214 with the milestones migration below).

**Milestones, distinctions and the Grail (Andy, Dec 24 2026: "these designs look great, let's implement them"; migration
`20261224000300_milestones_grail.sql`, applied to the live project Dec 24, Andy's "Put it live"):**
- Tone: understated, never corny. No points, streaks, confetti or comparison with other clients. The Grail must feel big and important, quietly.
- `milestones` (client_id, kind pieces/value, threshold, watch_id, reached_at, seen_at): pieces 1/3/6/12/24; value $20k/$50k/$100k/$250k/$500k/$1M/$2M/$5M
  (Andy named 20k, 50k, 250k, 500k, 1M "and so on"; the rest were added by Claude). Steps live in the migration AND `src/lib/milestones.ts`: change both.
  Written only by triggers on `watches` and `market_estimates`. `private.collection_value` must keep matching `estimatedTotal`. A milestone the client has seen
  stays for good; an unseen one disappears if it stops being true. Home announces it once (`MilestoneCard`, `mark_milestones_seen`). Andy can remove one.
- Distinctions (12, `src/lib/distinctions.ts`, marks in `public/marks/`): read from each watch's model and specs; `watches.complications` (null = automatic)
  is Andy's correction, under "Edit details" on the client page. Client screen: `/collection/record` ("Your record"), summary on Home (`RecordStrip`).
- `grails` (one open per client; status sought / trail / found; Andy's signed note; drawing, dial, metal): client names or changes it at `/wishlist/grail` only
  while "sought" (guard trigger); naming one files a contact request, so Andy gets a task. Shown full width on Home (`GrailBand`), in line until found, then in
  colour (`GrailDrawing`, our own drawings, never brand photos). Andy runs it from "The Grail" on the client page, with an optional email note.

Later phases (not built yet): `inventory_items` (status, featured, visibility, off_market, tiered first-look windows;
contact_requests will gain an `inventory_item_id`), `reports`, `first_refusals`, `statements` (quarterly PDF),
`events` + `rsvps`, `reviews` (annual curation memo), `occasions` (gift concierge).

## Phase plan
Client Home (`/`, Dec 14 2026, Andy's request): concise overview: welcome, tier/client no./since, collection value
band with up to 4 piece thumbnails, visible cash offers, latest Selected For Me, top 3 wishlist, recent requests.
My Collection moved to `/collection`. My Collection has a List / Grid switch (Andy, Dec 14): grid = 3 per row on desktop, 2 on phones
(`WatchTile`: photo, estimate range, live cash offer; opens the full card); choice kept in cookie `collection_view`. The header logo links home (`/` for clients, `/admin` for Andy).

Phase 1 (current) — build one screen at a time, stop after each for Andy's review:
1. Client "My Collection" — watches, photo, latest valuation + date, history, documents, signal selector, total value header. ✅ built
2. Client "My Wishlist" — view, add, remove (with confirm). Queue position is admin-set (guard trigger) and hidden from clients until Phase 3. ✅ built
3. Client "Selected For Me" — recommendations with Andy's note; Interested / Pass (changeable). ✅ built
4. Client "Contact Andy" — ask a question / request a cash offer / discuss a trade; shows their recent notes + status. ✅ built
5. Admin dashboard — `/admin` client list (tier, member no., value, open requests); `/admin/clients/[id]` edit profile +
   private notes, watches (incl. serial/purchase price), valuations, photo/document uploads, wishlist (incl. queue
   position), recommendations (with photo), request status; `/admin/requests` all requests. ✅ built
   Uploads go browser → Supabase Storage directly (avoids server body limits), then a server action records the row.
   **Client onboarding (Dec 14 2026):** Andy uses "+ Add client" on `/admin` (`AddClientForm` → `inviteClient`
   server action → Supabase Edge Function `invite-client`, source in `supabase/functions/invite-client/`, deployed
   with verify_jwt off because it checks the caller itself: signed in AND `profiles.role = 'admin'`, else 401/403).
   Only that function holds the secret key (built-in Edge Function env); the Next app still never does. It calls
   `auth.admin.inviteUserByEmail` with redirect `<site>/auth/welcome`; the action then fills tier/number/since/phone.
   "Resend invitation" on the client page re-invites (works until they accept). `/auth/welcome` (`SetPassword`)
   reads the email link (hash tokens, token_hash or code), then the client chooses a password (min 10). Login page
   has "Forgot password?" → `/auth/forgot` (implicit-flow reset email, same welcome page; generic reply, no
   account probing). Signed-in "Account" page (`/account`, `/admin/account`, via the name in the header):
   change password (needs current password). Not testable from the cloud sandbox (supabase.co blocked); the
   local fake (`/tmp/devtools/fakerest.mjs`) stands in for the function.
   Auth → URL Configuration set by Andy Dec 14 2026: Site URL `https://clients.bureautwelve.com`,
   Redirect URLs `https://clients.bureautwelve.com/**` and the phase-1 preview URL `/**`. Custom SMTP (Dec 14 2026, Andy): Resend account
   (Google login), domain bureautwelve.com added via GoDaddy auto-configure (us-east-1); Supabase SMTP = smtp.resend.com:465,
   user `resend`, sender `no-reply@bureautwelve.com` "Bureau Twelve". Resend domain Verified; test invite worked
   (Dec 14). Branded email templates in `supabase/email-templates/` (invite, reset-password; logo from
   clients.bureautwelve.com/brand/logo-light.png), pasted by Andy into Supabase Auth → Emails → Templates.
   **Archive / delete clients (Dec 14 2026, Andy; migration `20261214000800_client_archive.sql`):** "Account access"
   panel at the bottom of `/admin/clients/[id]` (`ClientAccessControls`). Archive = `profiles.archived_at` set + login
   banned (edge function `manage-client`, same admin check as invite-client); records kept, estimates not refreshed
   (`estimate_queue` skips archived), `requireClient` sends an archived session to `/login?inactive=1`. Restore lifts both.
   Delete only for archived clients, after typing the client's full name: removes their Storage files in all 3 buckets,
   then the auth user (every table cascades). Archived clients are listed separately under the admin table; an
   archived Twelve client still holds their number until Andy changes their tier.
   Note: `service_role` has NO table grants on public tables in the live project (Andy left "Grant API access" off),
   so edge functions must read/write tables as the calling admin (`asCaller`); the secret key is only for auth admin + Storage.
Then: two-client security walkthrough with Andy. ✅ **Passed Dec 13 2026** (Andy, on the Vercel preview, both fictional logins + admin).

### Later phases (Andy's plan, Dec 11 2026; all 10 "edge ideas" approved). Build only when Andy says go.
- **Phase 2 — Inventory, tiered first-look windows, Off-Market Board.** Client screen of Andy's featured in-stock
  pieces; highlights pinned top; "I'm interested" creates a contact request. Visibility by tier: The Twelve first
  (e.g. 48h early), then all clients (24h), then public. Off-market pieces are portal-only, some Twelve-only, never
  public. Curated, not a full WatchTrack dump. An inventory item can be sent to a client as a Selected For Me
  recommendation. **The Twelve is capped at 12 members** (enforced by trigger since Phase 1), numbered membership shown.
- **Phase 3 — Matching radar, discreet member exchange, sourcing queue.** Admin screen cross-referencing
  signals/wishlists against other clients' collections and inventory, with draft outreach. Clients only ever see
  anonymous matches ("a fellow client is open to offers"); Andy brokers both sides. Wishlist queue positions become
  visible to clients ("#2 in line"). First-refusal offers with countdown expiry.
- **Phase 4 — Market reports + tiered intelligence.** Andy writes in admin, publishes to a "Market Reports" archive,
  emails via Resend. The Twelve also get Andy's buy list and price alerts on their references.
- **Phase 5 — Quarterly Collection Statement, provenance/insurance vault, valuation book.** Private-bank-style PDF
  statement (value, movement, provenance); one-click insurance schedule export from documents/service history; admin
  total value across all clients, valuation refresh workflow, follow-up notes.
- **Phase 6 — Events & salons, annual reviews, gift concierge.** Events (collector dinners, studio nights, preview
  evenings, annual Twelve dinner) with RSVP, capacity, tier priority. Annual review booking + written curation memo.
  Occasion reminders for gift sourcing (admin side).
- **Phase 7 — Polish.** Branding, custom domain on Vercel, email notifications (recommendation added, first-look live,
  statement ready, event invite). Portal shows member number and member-since (physical numbered card is offline ops).
- **Bureau Twelve Intelligence (built Dec 14 2026, migration `20261214000300_ai_estimates.sql`, applied live).**
  Claude (`claude-opus-5-5` + web search, server-side refusal fallbacks on) via `src/lib/ai.ts`.
  (1) "Look up reference" button on watch forms fills brand/model/`watches.specs`; suggestion only, client confirms;
  clients limited to 20 lookups/hour (`ai_lookups`). (2) `market_estimates` (retail, client-visible) +
  `market_estimates_trade` (admin-only) written only through SECURITY DEFINER RPCs that require the secret in
  `private.app_secrets` ('ingest'), which must equal Vercel env `CRON_SECRET`. Daily Vercel cron
  (`vercel.json`, `/api/cron/estimates`) refreshes up to 6 watches older than `ESTIMATE_REFRESH_DAYS` (default 30);
  new client watches are estimated right after adding; admin has "Refresh now"/"Refresh all estimates".
  (3) `cash_offers` (one per watch): Andy's manual offer, visible to the client only when "show" is ticked.
  **Dec 14 display rework (migration `20261214000500_estimate_display.sql`, Andy):** clients never see Andy's own
  valuations (the `valuations` table is now Andy's private record). Client card shows only (1) the Bureau Twelve Market
  Estimate: deliberately CONSERVATIVE retail range (prompt weights sold prices, estimate in lower half), liquidity,
  typical time to sell ("60–90 days", "3–6 months"...), market note, optional `watch_notes` "Andy's note" (admin-only
  write); and (2) Andy's Cash Offer (`cash_offers.expires_on`; `liveOffer()` hides expired/unshown) framed as the price
  of immediacy vs the time to sell + fees, with "I'd like to proceed"; or "Request Andy's cash offer" (files a
  `cash_offer` contact request via `requestCashOffer`). Totals = sum of estimate midpoints (`estimatedTotal`).
  Verified working on the preview Dec 14 2026 (estimate + lookup). Andy: UI needs a polish pass across the board.
  Cost estimate: roughly $0.15–0.30 per valuation, 5–10¢ per lookup. Env vars: `ANTHROPIC_API_KEY`, `CRON_SECRET`.
- Why Claude Code over Lovable (Andy's call): ownership of code in his GitHub, higher design ceiling, same Supabase.
  Trade-off: Andy owns Supabase + Vercel accounts; Claude explains every step.

## Sample data
`supabase/seed.sql` creates two fictional clients (password `Fictional-Client-2026`):
Eleanor Ashby (The Twelve, No. 7) and Marcus Hale (Private Client, no number). Delete them before real clients are invited.
On the live project Marcus was emptied on Dec 24 (Andy: he should look brand new); the privacy test makes its own rows for him.

## Live Supabase project
- Project `bureau-twelve-portal`, ref `kbyczewwcfvnudlsgydb`, region us-east-2.
- URL `https://kbyczewwcfvnudlsgydb.supabase.co`; the app uses the publishable key (`sb_publishable_...`) via env vars.
- Applied migrations (Dec 13 2026, via the Supabase connector): phase1_schema, wishlist_queue_and_twelve_cap,
  tighten_function_access; Dec 14: client_added_watches, watch_includes, ai_estimates, wishlist_photos, estimate_display, photo_crop, tiers_twelve_numbers, client_archive; Dec 17: admin_tasks, task_buckets_priority (Andy approved); activity_and_auto_tasks, two_step_signin, email_updates (Andy approved, Dec 17). Seed applied. Privacy test 158/158 on the live project (Dec 17, after two_step_signin).
  Dec 24: invitations_and_welcome, andy_values applied and Edge Function `client-invitations` deployed (Andy: "put it all live now").
  Privacy test 178/178 on the live project (Dec 24; Andy must approve the connector's prompt within 60 seconds).
  Dec 24: milestones_grail applied; privacy test 214/214 on the live project. The approval prompt only appears on Andy's computer, not in the phone app.
  No one is invited until Andy says so; first run a full round of pre-launch checks with Andy (templates pasted, real test invitation).
- To run the privacy test through the connector, end the DO block with `raise exception 'PRIVACY TEST: ...'` instead
  of begin/rollback + select (the abort undoes everything and the message carries the result).

## Vercel
- Project `bureau-twelve-portal` in Andy's Vercel team "Bureau Twelve" (Hobby), imported from GitHub; production branch `main`.
- Env vars set in Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; Dec 14: `ANTHROPIC_API_KEY`, `CRON_SECRET` (Production + Preview).
- Phase 1 work lives on branch `phase-1` → Vercel preview deployments (behind Vercel login) for Andy's testing.
  `main` gets Phase 1 only after Andy signs off (two-client security test).
- Dec 24 2026: launch version merged to `main` (PR #7, includes #5 and #6), Andy's go-ahead on the decision card.
  Then PRs #8 ("we" voice), #9 (hand cursor, guide ending) and #10 (milestones, distinctions, the Grail).
- Dec 14 2026: design polish pass + Intelligence merged to `main` (PR #2, Andy's "Put it live"), live at clients.bureautwelve.com.
  `phase-1` continues as the working branch (main merged back in); merges to `main` always need Andy's go-ahead.

## Setting up Supabase (for Andy)
1. Run `supabase/migrations/*.sql` in order in the Supabase SQL editor, then `supabase/seed.sql`, then `supabase/tests/rls_check.sql`.
2. Create Andy's own login in Authentication > Users, then promote it:
   `update public.profiles set role = 'admin', full_name = 'Andy' where email = '<andy's email>';`
3. Set Auth → URL Configuration (Site URL + redirect URLs, see Client onboarding above).
4. Turn off public sign-ups (Authentication > Sign In / Providers > "Allow new users to sign up" off). Clients are added by Andy.

## Conventions
- Server Components fetch with `createClient()` from `src/lib/supabase/server.ts` (acts as the logged-in user, RLS applies).
- Pages call `requireClient()` / `requireAdmin()` from `src/lib/auth.ts`.
- Mutations are Server Actions that re-check the role, then rely on RLS as the real enforcement.
- Commit small steps with clear messages on a working branch.

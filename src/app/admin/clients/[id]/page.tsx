import Link from "next/link";
import { notFound } from "next/navigation";
import * as A from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { FileUploader } from "@/components/admin/FileUploader";
import { PhotoCropper } from "@/components/admin/PhotoCropper";
import { WishPhoto } from "@/components/WishPhoto";
import { ActionButton } from "@/components/admin/ActionButton";
import { TierFields } from "@/components/admin/TierFields";
import { ClientAccessControls } from "@/components/admin/ClientAccessControls";
import { ValueForm } from "@/components/admin/ValueForm";
import { AdminIntelligence } from "@/components/Intelligence";
import { ReferenceLookupButton } from "@/components/ReferenceLookupButton";
import { WatchOptionSelects } from "@/components/WatchOptionSelects";
import { RecommendationForm } from "@/components/admin/RecommendationForm";
import { emailConfigured } from "@/lib/notify";
import { GrailPanel } from "@/components/admin/GrailPanel";
import { RecordPanel } from "@/components/admin/RecordPanel";
import { RequestStatusForm } from "@/components/admin/RequestStatusForm";
import { TaskList } from "@/components/admin/TaskList";
import { adminInput, Disclosure, Field, Panel, SaveButton, TextArea } from "@/components/admin/ui";
import { estimatedTotal, formatRange, latestEstimate, marketEstimate, photoCrop, signFileUrls, sortedValuations, WATCH_SELECT } from "@/lib/collection";
import { DISTINCTIONS, watchDistinctions } from "@/lib/distinctions";
import { formatDate, formatLastSeen, formatMoney, invitationLine } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import {
  CONTACT_TYPE_LABEL,
  PRIORITY_LABEL,
  SIGNAL_LABEL,
  TIER_LABEL,
  twelveNumber,
  type AdminTask,
  type ContactRequest,
  type Grail,
  type Invitation,
  type Milestone,
  type Profile,
  type Recommendation,
  type TradeEstimate,
  type WatchWithDetails,
  type WishlistItem,
} from "@/lib/types";

type Private = { watch_id: string; serial: string | null; purchase_price: number | null };

function WatchFields({ w, p }: { w?: WatchWithDetails; p?: Private }) {
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      <Field label="Brand *" name="brand" defaultValue={w?.brand} required />
      <Field label="Model *" name="model" defaultValue={w?.model} required />
      <Field label="Reference" name="reference" defaultValue={w?.reference} />
      <ReferenceLookupButton />
      <Field label="Details" name="specs" defaultValue={w?.specs} className="sm:col-span-3" placeholder="Case size, material, movement (or use Look up)" />
      <Field label="Year" name="year" type="number" defaultValue={w?.year} />
      <Field label="Purchase date" name="purchase_date" type="date" defaultValue={w?.purchase_date} />
      <WatchOptionSelects condition={w?.condition} includes={w?.includes} selectClass={adminInput} />
      <Field label="Serial · admin only" name="serial" defaultValue={p?.serial} />
      <Field label="Purchase price · admin only" name="purchase_price" defaultValue={p?.purchase_price} placeholder="USD" />
      {w && (
        <fieldset className="sm:col-span-3">
          <legend className="eyebrow">Distinctions · on the client&rsquo;s record</legend>
          {/* What the description says now. If Andy leaves the ticks alone, they keep following it. */}
          <input type="hidden" name="complications_auto" value={w.complications ? "set-by-andy" : [...watchDistinctions(w)].sort().join()} />
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2.5 text-sm">
            {DISTINCTIONS.map((d) => (
              <label key={d.key} className="flex items-center gap-2">
                <input type="checkbox" name="complication" value={d.key} defaultChecked={watchDistinctions(w).includes(d.key)} />
                {d.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

function WishFields({ w }: { w?: WishlistItem }) {
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      <Field label="Brand *" name="brand" defaultValue={w?.brand} required />
      <Field label="Model *" name="model" defaultValue={w?.model} required />
      <Field label="Reference" name="reference" defaultValue={w?.reference} />
      <Field label="Target budget" name="target_budget" defaultValue={w?.target_budget} placeholder="USD" />
      <label className="block">
        <span className="eyebrow">Priority</span>
        <select name="priority" defaultValue={w?.priority ?? 2} className={adminInput}>
          <option value={1}>High</option>
          <option value={2}>Medium</option>
          <option value={3}>Low</option>
        </select>
      </label>
      <Field label="Queue position · admin" name="queue_position" type="number" defaultValue={w?.queue_position} />
      <TextArea label="Notes" name="notes" defaultValue={w?.notes} rows={2} className="sm:col-span-3" />
    </div>
  );
}

// Estimate refreshes and look-ups run as server actions from this page.
export const maxDuration = 300;

/** Trade figures only come with automatic estimates, so show the newest of those even after Andy sets a value. */
const tradeSource = (w: WatchWithDetails) => latestEstimate(w.market_estimates.filter((e) => !e.by_andy));

const defaultExpiry = () => new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);

export default async function AdminClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const invited = (await searchParams).invited;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const { data: profileRow } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!profileRow) notFound();
  const c = profileRow as Profile;

  const [{ data: noteRow }, { data: watchRows }, { data: wishRows }, { data: recRows }, { data: reqRows }, { data: taskRows }, { data: grailRows }, { data: stoneRows }] = await Promise.all([
    supabase.from("client_notes").select("notes").eq("client_id", id).maybeSingle(),
    supabase.from("watches").select(WATCH_SELECT).eq("client_id", id).order("created_at"),
    supabase.from("wishlist_items").select("*").eq("client_id", id).order("priority").order("created_at"),
    supabase.from("recommendations").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("contact_requests").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("admin_tasks").select("*").eq("client_id", id).order("created_at"),
    supabase.from("grails").select("*").eq("client_id", id).order("created_at"),
    supabase.from("milestones").select("*").eq("client_id", id).order("threshold"),
  ]);
  const tasks = (taskRows ?? []) as AdminTask[];
  const watches = (watchRows ?? []) as WatchWithDetails[];
  const wishes = (wishRows ?? []) as WishlistItem[];
  const recs = (recRows ?? []) as Recommendation[];
  const reqs = (reqRows ?? []) as ContactRequest[];
  const { data: privRows } = watches.length
    ? await supabase.from("watch_private").select("*").in("watch_id", watches.map((w) => w.id))
    : { data: [] };
  const priv = new Map(((privRows ?? []) as Private[]).map((p) => [p.watch_id, p]));
  const estimateIds = watches.map((w) => tradeSource(w)?.id).filter((x): x is string => !!x);
  const { data: tradeRows } = estimateIds.length
    ? await supabase.from("market_estimates_trade").select("*").in("estimate_id", estimateIds)
    : { data: [] };
  const trades = new Map(((tradeRows ?? []) as TradeEstimate[]).map((t) => [t.estimate_id, t]));
  const urls = await signFileUrls(supabase, watches.flatMap((w) => w.watch_files.map((f) => f.storage_path)));
  const recUrls = await signFileUrls(supabase, recs.map((r) => r.photo_path).filter((p): p is string => !!p), "recommendation-photos");
  const wishUrls = await signFileUrls(supabase, wishes.map((w) => w.photo_path).filter((p): p is string => !!p), "wishlist-photos");
  const watchName = new Map(watches.map((w) => [w.id, `${w.brand} ${w.model}`]));
  const firstName = c.full_name.split(" ")[0];
  const canEmail = emailConfigured() && c.email_updates !== false && !c.archived_at;
  const { total, counted, of } = estimatedTotal(watches);
  const { data: twelveRows } = await supabase.from("profiles").select("member_number").eq("tier", "the_twelve").neq("id", id);
  const twelveTaken = (twelveRows ?? []).map((r) => r.member_number as number).filter(Boolean);
  const { data: inviteRows } = await supabase
    .from("invitations")
    .select("client_id, sent_at, expires_at, accepted_at, by_client")
    .eq("client_id", id)
    .order("sent_at", { ascending: false })
    .limit(1);
  const waiting = invitationLine(c.last_seen_at, (inviteRows as Invitation[] | null)?.[0]);
  const profileProblem = (await searchParams).profile;

  return (
    <div className="space-y-10">
      <div>
        <Link href="/admin" className="text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink">← All clients</Link>
        {profileProblem && (
          <p className="mt-4 border-l-2 border-red-800/60 bg-cream-50 px-5 py-3 text-sm text-ink">
            {profileProblem === "twelve_full"
              ? "The Twelve already has twelve members, so this client\u2019s tier wasn\u2019t changed."
              : profileProblem === "number_taken"
                ? "That number in The Twelve is already taken. Please choose another."
                : "The profile couldn\u2019t be saved. Please try again."}
          </p>
        )}
        {c.archived_at && (
          <p className="mt-4 border-l-2 border-ink-soft/50 bg-cream-50 px-5 py-3 text-sm text-ink">
            Archived on {formatDate(c.archived_at)}. {firstName || "This client"} can&rsquo;t sign in. Restore access at the bottom of this page.
          </p>
        )}
        {invited && (
          <p className="mt-4 border-l-2 border-brass-400 bg-cream-50 px-5 py-3 text-sm text-ink">
            {invited === "partial"
              ? `Invitation sent to ${c.email}. Some details could not be saved (for example, The Twelve may be full); please check them below.`
              : `Invitation sent to ${c.email}. The link is open for one week. If it lapses, they can request a new one themselves.`}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="eyebrow">
              {TIER_LABEL[c.tier]}
              {c.tier === "the_twelve" && c.member_number != null && <> · {twelveNumber(c.member_number)}</>}
              {c.member_since && <> · since {formatDate(c.member_since)}</>}
            </div>
            <h1 className="mt-1 text-[2.6rem] text-ink">{c.full_name || c.email}</h1>
            <p className="mt-1 text-sm text-ink-soft">{[c.email, c.phone].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 text-xs text-ink-soft">{waiting ?? `Last seen: ${formatLastSeen(c.last_seen_at)}`}</p>
            {!c.archived_at && waiting && (
              <div className="mt-4">
              <ActionButton action={A.resendInvite.bind(null, id)} label="Resend invitation" busyLabel="Sending…" doneLabel="Invitation sent again." />
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="eyebrow">Estimated collection value</div>
            <div className="mt-1 font-serif text-4xl tabular-nums text-ink">{counted > 0 ? formatMoney(total) : "To be valued"}</div>
            {counted > 0 && counted < of && <div className="text-xs text-brass-600">{of - counted} of {of} pieces still to value</div>}
            <div className="mt-3 text-[0.72rem] tracking-[0.2em] uppercase">
              <span className="text-ink-soft">Collection schedule PDF: </span>
              <a href={`/admin/clients/${id}/schedule`} download className="text-brass-600 hover:text-ink">Client copy</a>
              <span className="text-ink-soft"> · </span>
              <a href={`/admin/clients/${id}/schedule?serials=1`} download className="text-brass-600 hover:text-ink">With serials</a>
            </div>
          </div>
        </div>
      </div>

      {/* Requests first: they are what needs attention */}
      <Panel title="Contact requests" aside={<span className="text-xs text-ink-soft">{reqs.filter((r) => r.status !== "closed").length} open</span>}>
        {reqs.length === 0 ? (
          <p className="text-sm text-ink-soft">None yet.</p>
        ) : (
          <ul className="divide-y divide-brass-500/20">
            {reqs.map((r) => (
              <li key={r.id} className="grid gap-3 py-4 md:grid-cols-[12rem_1fr_auto] md:gap-6">
                <div>
                  <div className="text-sm text-ink">{CONTACT_TYPE_LABEL[r.type]}</div>
                  <div className="text-xs text-ink-soft">{formatDate(r.created_at)}</div>
                </div>
                <div className="text-sm">
                  {r.watch_id && <div className="eyebrow">{watchName.get(r.watch_id)}</div>}
                  <p className="mt-1 whitespace-pre-line">{r.message}</p>
                </div>
                <RequestStatusForm clientId={id} id={r.id} status={r.status} />
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Your tasks"
        aside={<span className="text-xs text-ink-soft">{tasks.filter((t) => !t.done_at).length} open · only you see these</span>}
      >
        <TaskList
          bucket="client"
          tasks={tasks}
          clients={[]}
          fixedClientId={id}
          addLabel={`+ Add a task about ${firstName || "this client"}`}
          emptyText="No open tasks for this client."
        />
      </Panel>

      <GrailPanel
        clientId={id}
        firstName={firstName}
        grails={(grailRows ?? []) as Grail[]}
        watches={watches.map((w) => ({ id: w.id, label: `${w.brand} ${w.model}` }))}
        canEmail={canEmail}
      />

      <Panel
        title="Collection"
        aside={
          <span className="flex flex-wrap items-center gap-4 text-xs text-ink-soft">
            {watches.length} pieces
            {watches.length > 0 && (
              <ActionButton
                action={A.refreshClientEstimates.bind(null, id)}
                label="Refresh all estimates"
                busyLabel="Starting…"
                doneLabel="Refreshing in the background. Reload in a few minutes."
              />
            )}
          </span>
        }
      >
        <div className="space-y-10">
          {watches.map((w) => {
            const p = priv.get(w.id);
            const m = marketEstimate(w);
            const tradeFrom = tradeSource(w);
            const history = sortedValuations(w.valuations).reverse();
            const est = latestEstimate(w.market_estimates);
            const offer = w.cash_offers;
            return (
              <article key={w.id} id={`watch-${w.id}`} className="scroll-mt-24 border-b hairline pb-10 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="eyebrow">
                      {w.brand}
                      {w.added_by_client && <span className="ml-2 bg-forest-900 px-2 py-0.5 text-brass-300">Added by client</span>}
                    </div>
                    <h3 className="text-2xl text-ink">{w.model}</h3>
                    <p className="text-sm text-ink-soft">
                      {[w.reference && `Ref. ${w.reference}`, w.year, w.condition, w.includes].filter(Boolean).join(" · ")}
                    </p>
                    {w.specs && <p className="mt-1 text-xs text-ink-soft">{w.specs}</p>}
                    <p className="mt-1 text-xs text-ink-soft">
                      Serial {p?.serial ?? "—"} · Bought {formatDate(w.purchase_date)} for {formatMoney(p?.purchase_price)}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-serif text-2xl tabular-nums text-ink">{m ? formatRange(m.low, m.high) : "To be valued"}</div>
                    <div className="text-xs text-ink-soft">{m ? `${m.estimate.by_andy ? "Set by you" : "Automatic"}, ${formatDate(m.date)}` : "The client sees “Estimate to come”"}</div>
                    <div className="mt-2 inline-block border hairline px-3 py-1 text-[0.72rem] tracking-[0.2em] uppercase text-brass-600">
                      Client says: {SIGNAL_LABEL[w.signals?.status ?? "keep"]}
                    </div>
                  </div>
                </div>

                <div className="mt-6 grid gap-8 border-y hairline py-6 lg:grid-cols-[3fr_2fr]">
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <h4 className="eyebrow">Bureau Twelve Intelligence</h4>
                      <ActionButton
                        action={A.refreshWatchEstimate.bind(null, id, w.id)}
                        label={est?.by_andy ? "Go back to automatic" : est ? "Refresh now" : "Estimate now"}
                        busyLabel="Searching the market… up to a minute"
                        doneLabel="Updated."
                      />
                    </div>
                    <AdminIntelligence estimate={est} trade={tradeFrom ? trades.get(tradeFrom.id) ?? null : null} />
                    <div className="mt-5">
                      <ValueForm clientId={id} watchId={w.id} low={m?.low} high={m?.high} />
                    </div>
                    <form action={A.saveWatchNote.bind(null, id, w.id)} className="mt-5 flex flex-wrap items-end gap-4">
                      <Field
                        label="Your note under the estimate (client sees)"
                        name="andy_note"
                        defaultValue={w.watch_notes?.note}
                        placeholder="e.g. Strong example: I'd place yours at the top of the range"
                        className="min-w-[16rem] flex-1"
                      />
                      <SaveButton>Save note</SaveButton>
                    </form>
                  </div>
                  <form action={A.saveCashOffer.bind(null, id, w.id)} className="space-y-4">
                    <h4 className="eyebrow">Your cash offer</h4>
                    <Field label="Amount (USD)" name="amount" defaultValue={offer?.amount} placeholder="Leave empty for no offer" />
                    <Field label="Note to client" name="note" defaultValue={offer?.note} />
                    <Field label="Valid until" name="expires_on" type="date" defaultValue={offer?.expires_on ?? defaultExpiry()} />
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="show_to_client" defaultChecked={offer?.show_to_client ?? false} />
                      Show this offer to the client
                    </label>
                    {canEmail && (
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="notify" defaultChecked />
                        Email {firstName || "the client"} when the offer is ready (no figures in the email)
                      </label>
                    )}
                    <SaveButton>Save offer</SaveButton>
                  </form>
                </div>

                <div className="mt-6 grid gap-8 lg:grid-cols-2">
                  <div>
                    <h4 className="eyebrow mb-3">Your private valuations · the client never sees these</h4>
                    <ul className="space-y-2 text-sm">
                      {history.map((v) => (
                        <li key={v.id} className="flex items-baseline justify-between gap-3">
                          <span className="text-ink-soft">{formatDate(v.valued_on)}</span>
                          <span className="flex-1 truncate font-serif italic text-ink-soft">{v.note}</span>
                          <span className="tabular-nums">{formatMoney(v.estimated_value)}</span>
                          <ConfirmDelete action={A.deleteValuation.bind(null, id, v.id)} label="×" question="Delete this valuation?" />
                        </li>
                      ))}
                    </ul>
                    <form action={A.addValuation.bind(null, id, w.id)} className="mt-4 grid items-end gap-4 sm:grid-cols-[1fr_1fr_2fr_auto]">
                      <Field label="Private valuation" name="estimated_value" required placeholder="USD" />
                      <Field label="Date" name="valued_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
                      <Field label="Private note" name="note" />
                      <SaveButton>Add</SaveButton>
                    </form>
                  </div>
                  <div>
                    <h4 className="eyebrow mb-3">Photos &amp; documents</h4>
                    {w.watch_files.length === 0 && <p className="text-sm text-ink-soft">None yet.</p>}
                    {w.watch_files.filter((f) => f.kind === "photo" && urls.get(f.storage_path)).length > 0 && (
                      <ul className="space-y-6">
                        {w.watch_files
                          .filter((f) => f.kind === "photo" && urls.get(f.storage_path))
                          .map((f) => {
                            const c = photoCrop(f);
                            return (
                              <li key={f.id} className="border-b hairline pb-6">
                                <PhotoCropper
                                  clientId={id}
                                  watchId={w.id}
                                  fileId={f.id}
                                  src={urls.get(f.storage_path)!}
                                  label={`${f.label}${f.uploaded_by === id ? " · from client" : ""}`}
                                  initial={{ x: c.focus.x, y: c.focus.y, zoom: c.zoom }}
                                />
                                <div className="mt-3 text-right">
                                  <ConfirmDelete action={A.deleteWatchFile.bind(null, id, f.id)} label="Remove photo" question="Remove this photo?" />
                                </div>
                              </li>
                            );
                          })}
                      </ul>
                    )}
                    {w.watch_files.some((f) => f.kind === "document") && (
                      <ul className="mt-4 space-y-2 text-sm">
                        {w.watch_files
                          .filter((f) => f.kind === "document")
                          .map((f) => (
                            <li key={f.id} className="flex items-center justify-between gap-3">
                              <span className="flex items-center gap-3">
                                <a href={urls.get(f.storage_path)} target="_blank" rel="noreferrer" className="border-b border-brass-400/40">
                                  {f.label}
                                </a>
                                <span className="text-xs text-ink-soft">document{f.uploaded_by === id && " · from client"}</span>
                              </span>
                              <ConfirmDelete action={A.deleteWatchFile.bind(null, id, f.id)} label="Remove" question="Remove this file?" />
                            </li>
                          ))}
                      </ul>
                    )}
                    <div className="mt-4">
                      <FileUploader clientId={id} watchId={w.id} />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
                  <Disclosure summary="Edit details">
                    <form action={A.updateWatch.bind(null, id, w.id)} className="space-y-5">
                      <WatchFields w={w} p={p} />
                      <SaveButton>Save watch</SaveButton>
                    </form>
                  </Disclosure>
                  <ConfirmDelete
                    action={A.deleteWatch.bind(null, id, w.id)}
                    label="Delete watch"
                    question={`Delete the ${w.brand} ${w.model}, its valuations and files?`}
                  />
                </div>
              </article>
            );
          })}
          <Disclosure summary="+ Add a watch">
            <form action={A.addWatch.bind(null, id)} className="space-y-5">
              <WatchFields />
              <SaveButton>Add watch</SaveButton>
            </form>
          </Disclosure>
        </div>
      </Panel>

      <RecordPanel clientId={id} watches={watches} milestones={(stoneRows ?? []) as Milestone[]} total={total} />

      <div className="grid gap-10 xl:grid-cols-2">
        <Panel title="Wishlist">
          <ul className="space-y-6">
            {wishes.map((w) => (
              <li key={w.id} className="border-b hairline pb-5">
                <div className="flex items-start justify-between gap-4">
                  <WishPhoto asAdmin size="sm" clientId={id} itemId={w.id} src={w.photo_path ? wishUrls.get(w.photo_path) : undefined} label={`${w.brand} ${w.model}`} />
                  <div className="min-w-0 flex-1">
                    <div className="eyebrow">{w.brand}</div>
                    <div className="font-serif text-xl text-ink">{w.model}</div>
                    <div className="text-xs text-ink-soft">
                      {[w.reference && `Ref. ${w.reference}`, `${PRIORITY_LABEL[w.priority]} priority`, w.queue_position != null && `Queue #${w.queue_position}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    {w.notes && <p className="mt-1 font-serif italic text-ink-soft">{w.notes}</p>}
                  </div>
                  <div className="text-right font-serif text-lg tabular-nums">{formatMoney(w.target_budget)}</div>
                </div>
                <div className="mt-3 flex items-start justify-between gap-4">
                  <Disclosure summary="Edit">
                    <form action={A.updateWishlistItem.bind(null, id, w.id)} className="space-y-4">
                      <WishFields w={w} />
                      <SaveButton />
                    </form>
                  </Disclosure>
                  <ConfirmDelete action={A.deleteWishlistItem.bind(null, id, w.id)} label="Delete" question="Delete this wish?" />
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <Disclosure summary="+ Add to their wishlist">
              <form action={A.addWishlistItem.bind(null, id)} className="space-y-4">
                <WishFields />
                <SaveButton>Add</SaveButton>
              </form>
            </Disclosure>
          </div>
        </Panel>

        <Panel title="Profile & private notes">
          <form action={A.updateClientProfile.bind(null, id)} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" name="full_name" defaultValue={c.full_name} />
              <Field label="Phone" name="phone" defaultValue={c.phone} />
              <TierFields tier={c.tier} number={c.member_number} taken={twelveTaken} />
              <Field label="Client since" name="member_since" type="date" defaultValue={c.member_since} />
            </div>
            <TextArea label="Preferences (client can see)" name="preferences" defaultValue={c.preferences} rows={3} />
            <TextArea label="Private notes (only you see these)" name="private_notes" defaultValue={noteRow?.notes} rows={3} />
            <SaveButton>Save profile</SaveButton>
          </form>
        </Panel>
      </div>

      <Panel title="Selected For Me">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h3 className="eyebrow mb-4">New recommendation for {firstName || "this client"}</h3>
            <RecommendationForm clientId={id} firstName={firstName} canEmail={canEmail} />
            {emailConfigured() && !canEmail && !c.archived_at && (
              <p className="mt-3 text-xs text-ink-soft">{firstName || "This client"} has turned off email notes, so nothing will be emailed.</p>
            )}
          </div>
          <div>
            <h3 className="eyebrow mb-4">Sent</h3>
            {recs.length === 0 ? (
              <p className="text-sm text-ink-soft">Nothing sent yet.</p>
            ) : (
              <ul className="space-y-5">
                {recs.map((r) => (
                  <li key={r.id} className="flex gap-4 border-b hairline pb-5">
                    {r.photo_path && recUrls.get(r.photo_path) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={recUrls.get(r.photo_path)} alt="" className="h-16 w-16 border hairline object-cover" />
                    )}
                    <div className="flex-1">
                      <div className="font-serif text-lg text-ink">{r.description}</div>
                      <div className="text-xs text-ink-soft">
                        {formatMoney(r.price)} · sent {formatDate(r.created_at)}
                      </div>
                      <div className={`mt-1 text-xs uppercase tracking-[0.2em] ${r.response === "interested" ? "text-brass-600" : "text-ink-soft"}`}>
                        {r.response === "interested" ? "Interested" : r.response === "pass" ? "Passed" : "Awaiting reply"}
                        {r.responded_at && ` · ${formatDate(r.responded_at)}`}
                      </div>
                    </div>
                    <ConfirmDelete action={A.deleteRecommendation.bind(null, id, r.id)} label="Withdraw" question="Withdraw this recommendation?" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Panel>

      <Panel title="Account access">
        <ClientAccessControls
          name={c.full_name || c.email}
          archivedOn={c.archived_at ? formatDate(c.archived_at) : null}
          archive={A.archiveClient.bind(null, id)}
          restore={A.restoreClient.bind(null, id)}
          remove={A.deleteClient.bind(null, id)}
        />
      </Panel>
    </div>
  );
}

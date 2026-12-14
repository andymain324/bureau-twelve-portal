"use client";

import { useActionState, useState } from "react";
import { inviteClient, type InviteState } from "@/app/admin/actions";
import { adminInput } from "./ui";

const today = () => new Date().toISOString().slice(0, 10);

/** Andy adds a client: they receive an invitation email and choose their own password. */
export function AddClientForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<InviteState, FormData>(inviteClient, { error: null });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-forest-900 px-6 py-3 text-[0.65rem] tracking-[0.25em] uppercase text-brass-300 transition hover:bg-forest-800"
      >
        + Add client
      </button>
    );
  }

  return (
    <form action={action} className="border hairline bg-cream-50 p-8">
      <h2 className="text-2xl text-ink">Add a client</h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">
        They&rsquo;ll receive an invitation email from Bureau Twelve with a link to choose their own password. You never need to
        send one.
      </p>
      <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block">
          <span className="eyebrow">Full name *</span>
          <input name="full_name" required maxLength={120} autoComplete="off" placeholder="e.g. Eleanor Ashby" className={adminInput} />
        </label>
        <label className="block">
          <span className="eyebrow">Email *</span>
          <input name="email" type="email" required maxLength={254} autoComplete="off" placeholder="name@example.com" className={adminInput} />
        </label>
        <label className="block">
          <span className="eyebrow">Phone</span>
          <input name="phone" maxLength={40} autoComplete="off" placeholder="Optional" className={adminInput} />
        </label>
        <label className="block">
          <span className="eyebrow">Tier</span>
          <select name="tier" defaultValue="client" className={adminInput}>
            <option value="client">Client</option>
            <option value="collector">Collector</option>
            <option value="the_twelve">The Twelve</option>
          </select>
        </label>
        <label className="block">
          <span className="eyebrow">Client number</span>
          <input name="member_number" type="number" min={1} autoComplete="off" placeholder="Optional" className={adminInput} />
        </label>
        <label className="block">
          <span className="eyebrow">Client since</span>
          <input name="member_since" type="date" defaultValue={today()} className={adminInput} />
        </label>
      </div>
      {state.error && <p className="mt-6 text-sm text-red-800">{state.error}</p>}
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <button
          disabled={pending}
          className="bg-forest-900 px-7 py-3 text-[0.65rem] tracking-[0.25em] uppercase text-brass-300 transition hover:bg-forest-800 disabled:opacity-50"
        >
          {pending ? "Sending invitation…" : "Send invitation"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-[0.62rem] tracking-[0.22em] uppercase text-ink-soft hover:text-ink">
          Cancel
        </button>
      </div>
    </form>
  );
}

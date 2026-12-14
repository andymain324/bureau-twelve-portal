"use client";

import { useState, useTransition } from "react";
import { adminInput } from "@/components/admin/ui";

type Result = { error: string | null };

const outline =
  "border border-forest-900 px-4 py-1.5 text-[0.6rem] tracking-[0.22em] uppercase text-ink transition hover:bg-forest-900 hover:text-brass-300 disabled:opacity-40";
const quiet = "text-[0.62rem] tracking-[0.2em] uppercase transition";

/** Archive / restore / permanently delete a client. Delete only appears once a client is archived. */
export function ClientAccessControls({
  name,
  archivedOn,
  archive,
  restore,
  remove,
}: {
  name: string;
  archivedOn: string | null;
  archive: () => Promise<Result>;
  restore: () => Promise<Result>;
  remove: (typedName: string) => Promise<Result>;
}) {
  const first = name.split(" ")[0] || "This client";
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      setError(r.error);
      if (!r.error) setAsking(false);
    });

  if (!archivedOn)
    return (
      <div className="space-y-4">
        <p className="max-w-xl text-sm text-ink-soft">
          Archiving stops {first} signing in. Every record stays as it is, and you can restore access at any time.
        </p>
        {!asking ? (
          <button type="button" onClick={() => setAsking(true)} className={outline}>
            Archive client
          </button>
        ) : (
          <span className="flex flex-wrap items-center gap-4">
            <span className="text-sm text-ink">Archive {name}?</span>
            <button type="button" disabled={pending} onClick={() => run(archive)} className={outline}>
              {pending ? "Archiving…" : "Yes, archive"}
            </button>
            <button type="button" onClick={() => setAsking(false)} className={`${quiet} text-ink-soft`}>
              Cancel
            </button>
          </span>
        )}
        {error && <p className="text-xs text-red-800">{error}</p>}
      </div>
    );

  const matches = typed.trim().toLowerCase() === name.trim().toLowerCase();
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <p className="max-w-xl text-sm text-ink-soft">
          Archived on {archivedOn}. {first} can&rsquo;t sign in, and their estimates are no longer refreshed.
        </p>
        <button type="button" disabled={pending} onClick={() => run(restore)} className={outline}>
          {pending && !asking ? "Restoring…" : "Restore access"}
        </button>
      </div>
      <div className="border-t hairline pt-6">
        {!asking ? (
          <button type="button" onClick={() => setAsking(true)} className={`${quiet} text-ink-soft/70 hover:text-red-800`}>
            Delete permanently
          </button>
        ) : (
          <div className="max-w-xl space-y-4">
            <p className="text-sm text-red-900">
              This removes {name}&rsquo;s login and every record: collection, photos, documents, wishlist, selections and
              requests. It can&rsquo;t be undone.
            </p>
            <label className="block">
              <span className="eyebrow">Type {name} to confirm</span>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={adminInput} />
            </label>
            <span className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={!matches || pending}
                onClick={() => run(() => remove(typed))}
                className="bg-red-900 px-5 py-2 text-[0.6rem] tracking-[0.22em] uppercase text-cream-50 transition hover:bg-red-800 disabled:opacity-30"
              >
                {pending ? "Deleting…" : "Delete permanently"}
              </button>
              <button type="button" onClick={() => { setAsking(false); setTyped(""); }} className={`${quiet} text-ink-soft`}>
                Cancel
              </button>
            </span>
          </div>
        )}
        {error && <p className="mt-3 text-xs text-red-800">{error}</p>}
      </div>
    </div>
  );
}

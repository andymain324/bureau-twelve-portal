import { removeOwnFile, removeOwnWatch, updateOwnWatch } from "@/app/(client)/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { FileUploader } from "@/components/admin/FileUploader";
import { OwnWatchFields } from "@/components/OwnWatchForm";
import type { WatchWithDetails } from "@/lib/types";

/** What a client can do to one of their own watches: add photos/papers to any,
 *  and edit or remove the pieces they added themselves. The database enforces the same. */
export function OwnWatchTools({ watch, clientId }: { watch: WatchWithDetails; clientId: string }) {
  const mine = watch.watch_files.filter((f) => f.uploaded_by === clientId);
  return (
    <details className="group border-t hairline pt-5">
      <summary className="cursor-pointer list-none text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink">
        <span className="group-open:hidden">{watch.added_by_client ? "Photos, papers & details" : "Add photos or papers"}</span>
        <span className="hidden group-open:inline">Close</span>
      </summary>
      <div className="mt-6 space-y-8">
        <section>
          <h3 className="eyebrow mb-3">Add a photo or document</h3>
          <FileUploader clientId={clientId} watchId={watch.id} asClient />
          {mine.length > 0 && (
            <ul className="mt-5 space-y-2 text-sm">
              {mine.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3">
                  <span>
                    {f.label} <span className="text-xs text-ink-soft">· {f.kind}</span>
                  </span>
                  <ConfirmDelete action={removeOwnFile.bind(null, f.id)} label="Remove" question="Remove this file?" />
                </li>
              ))}
            </ul>
          )}
        </section>
        {watch.added_by_client && (
          <section>
            <h3 className="eyebrow mb-4">Details</h3>
            <form action={updateOwnWatch.bind(null, watch.id)} className="space-y-6">
              <OwnWatchFields w={watch} />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button className="bg-forest-900 px-6 py-2.5 text-[0.72rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800">
                  Save details
                </button>
                <ConfirmDelete
                  action={removeOwnWatch.bind(null, watch.id)}
                  label="Remove from my collection"
                  question={`Remove the ${watch.brand} ${watch.model}?`}
                />
              </div>
            </form>
          </section>
        )}
      </div>
    </details>
  );
}

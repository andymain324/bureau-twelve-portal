import { setRequestStatusForm } from "@/app/admin/actions";
import { CONTACT_STATUS_LABEL, type ContactStatus } from "@/lib/types";
import { adminInput } from "./ui";

export function RequestStatusForm({ clientId, id, status }: { clientId: string; id: string; status: ContactStatus }) {
  return (
    <form action={setRequestStatusForm.bind(null, clientId, id)} className="flex items-end gap-3">
      <select name="status" defaultValue={status} className={`${adminInput} w-36`}>
        {(Object.keys(CONTACT_STATUS_LABEL) as ContactStatus[]).map((s) => (
          <option key={s} value={s}>
            {s === "new" ? "New" : s === "in_progress" ? "In progress" : "Closed"}
          </option>
        ))}
      </select>
      <button className="text-[0.62rem] tracking-[0.2em] uppercase text-brass-600 hover:text-forest-900">Update</button>
    </form>
  );
}

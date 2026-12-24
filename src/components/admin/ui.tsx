// Small building blocks for the admin screens.
export const adminInput =
  "mt-1 w-full border-0 border-b hairline bg-transparent px-0 py-1.5 text-sm text-ink placeholder:text-ink-soft/40 focus:border-brass-500 focus:ring-0 focus:outline-none";

export function Field({
  label,
  name,
  defaultValue,
  type = "text",
  placeholder,
  required,
  className = "",
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  type?: string;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="eyebrow">{label}</span>
      <input
        autoComplete="off"
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue ?? ""}
        step={type === "number" ? "any" : undefined}
        className={adminInput}
      />
    </label>
  );
}

export function TextArea({ label, name, defaultValue, rows = 3, placeholder, required, className = "" }: {
  label: string; name: string; defaultValue?: string | null; rows?: number; placeholder?: string; required?: boolean; className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="eyebrow">{label}</span>
      <textarea name={name} rows={rows} required={required} placeholder={placeholder} defaultValue={defaultValue ?? ""} className={adminInput} />
    </label>
  );
}

export function SaveButton({ children = "Save" }: { children?: React.ReactNode }) {
  return (
    <button className="bg-forest-900 px-6 py-2.5 text-[0.72rem] tracking-[0.18em] uppercase text-brass-300 transition hover:bg-forest-800">
      {children}
    </button>
  );
}

export function Panel({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="border hairline bg-cream-50">
      <header className="flex items-center justify-between border-b hairline px-6 py-4 lg:px-8">
        <h2 className="text-2xl text-ink">{title}</h2>
        {aside}
      </header>
      <div className="p-6 lg:p-8">{children}</div>
    </section>
  );
}

/** A collapsed "+ Add …" or "Edit" area that opens in place. */
export function Disclosure({ summary, children, open }: { summary: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="group" open={open}>
      <summary className="cursor-pointer list-none text-[0.72rem] tracking-[0.18em] uppercase text-brass-600 hover:text-ink">
        <span className="group-open:hidden">{summary}</span>
        <span className="hidden group-open:inline">Close</span>
      </summary>
      <div className="mt-5">{children}</div>
    </details>
  );
}

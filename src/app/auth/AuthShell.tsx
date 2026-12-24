import { FullLogo } from "@/components/Monogram";

/** The quiet dark green frame shared by sign-in, welcome and password pages. */
export function AuthShell({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-forest-950 px-6 py-16">
      <div className="w-full max-w-sm text-center">
        <h1 className="sr-only">Bureau Twelve</h1>
        <FullLogo light width={260} className="mx-auto" />
        <p className="mt-8 text-[0.72rem] tracking-[0.45em] uppercase text-brass-300">Private Client Suite</p>
        <div className="mx-auto my-10 h-px w-16 bg-brass-400/50" />
        {title && <h2 className="mb-8 font-serif text-2xl text-cream-50">{title}</h2>}
        <div className="text-left">{children}</div>
      </div>
    </main>
  );
}

export const authField =
  "w-full border-0 border-b hairline bg-transparent px-0 py-2.5 text-cream-50 placeholder:text-cream-50/30 focus:border-brass-300 focus:ring-0 focus:outline-none";
export const authButton =
  "w-full border border-brass-400 py-3 text-xs tracking-[0.18em] uppercase text-brass-300 transition hover:bg-brass-400 hover:text-forest-950 disabled:opacity-50";

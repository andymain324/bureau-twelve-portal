import { Monogram } from "@/components/Monogram";

/** Full-screen green page for the rare wrong turn. */
export function QuietPage({ title, children, action }: { title: string; children: React.ReactNode; action: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-forest-950 px-6 py-16 text-center">
      <div className="max-w-md">
        <Monogram size={120} className="mx-auto" />
        <h1 className="mt-10 text-3xl leading-snug text-cream-50">{title}</h1>
        <p className="mt-4 text-base leading-relaxed text-cream-50/80">{children}</p>
        <div className="mt-10">{action}</div>
      </div>
    </main>
  );
}

export const quietAction =
  "inline-block border border-brass-400 px-8 py-3.5 text-[0.75rem] tracking-[0.2em] uppercase text-brass-300 transition hover:bg-brass-400 hover:text-forest-950";

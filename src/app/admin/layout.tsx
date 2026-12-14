import { ClientNav } from "@/components/ClientNav";
import { Wordmark } from "@/components/Monogram";
import { logout } from "@/app/login/actions";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <div className="min-h-screen">
      <header className="bg-forest-950 text-cream-50">
        <div className="mx-auto max-w-7xl px-6 pt-7 lg:px-10">
          <div className="flex items-start justify-between gap-6">
            <Wordmark light href="/admin" />
            <div className="text-right">
              <div className="font-serif text-lg">{me.full_name || "Andy"}</div>
              <div className="mt-0.5 text-[0.65rem] tracking-[0.25em] uppercase text-brass-300">Dealer · Admin</div>
              <form action={logout}>
                <button className="mt-2 text-[0.65rem] tracking-[0.2em] uppercase text-cream-50/40 hover:text-cream-50">Sign out</button>
              </form>
            </div>
          </div>
          <div className="mt-8">
            <ClientNav
              items={[
                { href: "/admin", label: "Clients", ready: true },
                { href: "/admin/requests", label: "Requests", ready: true },
              ]}
            />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10">{children}</main>
    </div>
  );
}

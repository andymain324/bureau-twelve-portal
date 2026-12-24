import { SiteHeader } from "@/components/SiteHeader";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <div className="min-h-screen">
      <SiteHeader
        wide
        home="/admin"
        account="/admin/account"
        name={`${me.full_name || "Andy"} · Admin`}
        nav={[
          { href: "/admin", label: "Clients", ready: true },
          { href: "/admin/requests", label: "Requests", ready: true },
          { href: "/admin/values", label: "Values", ready: true },
          { href: "/admin/tasks", label: "Tasks", ready: true },
        ]}
      />
      <main className="mx-auto max-w-7xl px-6 py-12 lg:px-10">{children}</main>
    </div>
  );
}

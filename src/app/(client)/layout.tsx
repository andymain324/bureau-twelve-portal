import { type NavItem } from "@/components/ClientNav";
import { SiteHeader } from "@/components/SiteHeader";
import { requireClient } from "@/lib/auth";

const NAV: NavItem[] = [
  { href: "/", label: "Home", ready: true },
  { href: "/collection", label: "My Collection", ready: true },
  { href: "/wishlist", label: "My Wishlist", ready: true },
  { href: "/selected", label: "Selected For Me", ready: true },
  { href: "/available", label: "Available", ready: true },
  { href: "/contact", label: "Concierge", ready: true },
];

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireClient();
  return (
    <div className="min-h-screen overflow-x-clip">
      <SiteHeader home="/" nav={NAV} name={profile.full_name || profile.email} account="/account" />
      <main className="mx-auto max-w-6xl px-6 py-12 lg:px-10 lg:py-16">{children}</main>
      <footer className="mx-auto max-w-6xl px-6 pb-12 lg:px-10">
        <div className="border-t hairline pt-6 text-center text-[0.72rem] tracking-[0.18em] uppercase text-ink-soft">
          Bureau Twelve Timepieces · Private &amp; Confidential
        </div>
      </footer>
    </div>
  );
}

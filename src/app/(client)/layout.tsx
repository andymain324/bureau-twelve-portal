import { ClientNav, type NavItem } from "@/components/ClientNav";
import { Wordmark } from "@/components/Monogram";
import { logout } from "@/app/login/actions";
import { requireClient } from "@/lib/auth";
import { TIER_LABEL } from "@/lib/types";

const NAV: NavItem[] = [
  { href: "/", label: "Home", ready: true },
  { href: "/collection", label: "My Collection", ready: true },
  { href: "/wishlist", label: "My Wishlist", ready: true },
  { href: "/selected", label: "Selected For Me", ready: true },
  { href: "/contact", label: "Contact Andy", ready: true },
];

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireClient();
  return (
    <div className="min-h-screen">
      <header className="bg-forest-950 text-cream-50">
        <div className="mx-auto max-w-6xl px-6 pt-8 lg:px-10">
          <div className="flex items-start justify-between gap-6">
            <Wordmark light href="/" />
            <div className="text-right">
              <div className="font-serif text-lg">{profile.full_name || profile.email}</div>
              <div className="mt-0.5 text-[0.65rem] tracking-[0.25em] uppercase text-brass-300">
                {TIER_LABEL[profile.tier]}
                {profile.member_number != null && <> · No. {String(profile.member_number).padStart(3, "0")}</>}
              </div>
              <form action={logout}>
                <button className="mt-2 text-[0.65rem] tracking-[0.2em] uppercase text-cream-50/40 hover:text-cream-50">
                  Sign out
                </button>
              </form>
            </div>
          </div>
          <div className="mt-10">
            <ClientNav items={NAV} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-14 lg:px-10">{children}</main>
      <footer className="mx-auto max-w-6xl px-6 pb-12 lg:px-10">
        <div className="border-t hairline pt-6 text-center text-[0.65rem] tracking-[0.3em] uppercase text-ink-soft/60">
          Bureau Twelve Timepieces · Private &amp; Confidential
        </div>
      </footer>
    </div>
  );
}

import Link from "next/link";
import { ClientNav, type NavItem } from "@/components/ClientNav";
import { Wordmark } from "@/components/Monogram";
import { logout } from "@/app/login/actions";

/** Whisper-thin header shared by the client and admin areas: logo, inline nav, name + sign out. */
export function SiteHeader({
  home,
  nav,
  name,
  account,
  wide = false,
}: {
  home: string;
  nav: NavItem[];
  name: string;
  /** Link for the name: the person's own account page (change password). */
  account: string;
  wide?: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 bg-forest-950/[0.97] text-cream-50 backdrop-blur">
      <div className={`mx-auto ${wide ? "max-w-7xl" : "max-w-6xl"} px-6 lg:px-10`}>
        <div className="flex h-14 items-center gap-8 lg:h-16">
          <Wordmark light href={home} width={128} />
          <div className="hidden min-w-0 flex-1 md:block">
            <ClientNav items={nav} />
          </div>
          <div className="ml-auto flex shrink-0 items-baseline gap-4">
            <Link href={account} title="Your account" className="hidden font-serif text-sm text-cream-50/85 hover:text-cream-50 sm:inline">
              {name}
            </Link>
            <Link href={account} className="text-[0.58rem] tracking-[0.22em] uppercase text-cream-50/45 hover:text-cream-50 sm:hidden">
              Account
            </Link>
            <form action={logout}>
              <button className="text-[0.58rem] tracking-[0.22em] uppercase text-cream-50/45 hover:text-cream-50">Sign out</button>
            </form>
          </div>
        </div>
        <div className="pb-2 md:hidden">
          <ClientNav items={nav} />
        </div>
      </div>
    </header>
  );
}

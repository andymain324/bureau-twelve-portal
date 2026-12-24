import Link from "next/link";
import { ClientNav, type NavItem } from "@/components/ClientNav";
import { MobileMenu } from "@/components/MobileMenu";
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
          <div className="hidden min-w-0 flex-1 xl:block">
            <ClientNav items={nav} />
          </div>
          <div className="ml-auto hidden shrink-0 items-baseline gap-4 xl:flex">
            <Link href={account} title="Your account" className="font-serif text-sm text-cream-50/85 hover:text-cream-50">
              {name}
            </Link>
            <form action={logout}>
              <button className="text-[0.7rem] tracking-[0.18em] uppercase text-cream-50/75 hover:text-cream-50">Sign out</button>
            </form>
          </div>
          <div className="ml-auto xl:hidden">
            <MobileMenu items={nav} account={account} name={name} />
          </div>
        </div>
      </div>
    </header>
  );
}

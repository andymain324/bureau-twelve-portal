"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { NavItem } from "@/components/ClientNav";
import { logout } from "@/app/login/actions";

const isActive = (path: string, href: string) => (href === "/" || href === "/admin" ? path === href : path.startsWith(href));

/** Phones and tablets: one quiet "Menu" button that opens every page, full screen. */
export function MobileMenu({ items, account, name }: { items: NavItem[]; account: string; name: string }) {
  const path = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  // Arriving on a page always closes the menu.
  useEffect(() => ref.current?.close(), [path]);
  const foot = "flex min-h-11 items-center text-[0.75rem] tracking-[0.18em] uppercase text-cream-50/80 hover:text-cream-50";
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="-mr-2 flex min-h-11 items-center px-2 text-[0.75rem] tracking-[0.2em] uppercase text-brass-300 hover:text-cream-50"
      >
        Menu
      </button>
      <dialog ref={ref} aria-label="Menu" className="m-0 h-dvh max-h-none w-screen max-w-none bg-forest-950 text-cream-50 backdrop:bg-forest-950">
        <div className="flex min-h-full flex-col px-6 pb-8">
          <div className="flex h-14 items-center justify-between">
            <span className="font-serif text-sm text-cream-50/80">{name}</span>
            <button type="button" onClick={close} className="-mr-2 flex min-h-11 items-center px-2 text-[0.75rem] tracking-[0.2em] uppercase text-brass-300">
              Close
            </button>
          </div>
          <nav className="my-auto py-6">
            <ul>
              {items.map((item) => (
                <li key={item.href} className="border-b border-brass-400/20 last:border-0">
                  <Link
                    href={item.href}
                    onClick={close}
                    aria-current={isActive(path, item.href) ? "page" : undefined}
                    className={`block py-4 font-serif text-[1.6rem] ${isActive(path, item.href) ? "text-brass-300" : "text-cream-50"}`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center justify-between">
            <Link href={account} onClick={close} className={foot}>
              Your account
            </Link>
            <form action={logout}>
              <button className={foot}>Sign out</button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}

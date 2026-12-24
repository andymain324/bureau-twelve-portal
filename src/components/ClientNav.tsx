"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; ready: boolean };

/** Inline header navigation: tracked uppercase, a hairline brass underline marks the current page. */
export function ClientNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="-mx-1 flex gap-x-6 overflow-x-auto px-1 [scrollbar-width:none]">
      {items.map((item) => {
        const active =
          item.href === "/" || item.href === "/admin"
            ? path === item.href || (item.href === "/admin" && path.startsWith("/admin/clients"))
            : path.startsWith(item.href);
        const base = "whitespace-nowrap border-b py-1.5 text-[0.72rem] tracking-[0.14em] uppercase transition";
        if (!item.ready)
          return (
            <span key={item.href} className={`${base} cursor-default border-transparent text-cream-50/25`} title="Coming soon">
              {item.label}
            </span>
          );
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`${base} ${active ? "border-brass-400 text-brass-300" : "border-transparent text-cream-50/75 hover:text-cream-50"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

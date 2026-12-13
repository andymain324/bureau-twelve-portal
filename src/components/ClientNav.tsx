"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; ready: boolean };

export function ClientNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap gap-x-8 gap-y-2">
      {items.map((item) => {
        const active = item.href === "/" || item.href === "/admin" ? path === item.href || (item.href === "/admin" && path.startsWith("/admin/clients")) : path.startsWith(item.href);
        const base = "pb-3 text-[0.7rem] tracking-[0.25em] uppercase border-b transition";
        if (!item.ready)
          return (
            <span key={item.href} className={`${base} border-transparent text-cream-50/25 cursor-default`} title="Coming soon">
              {item.label}
            </span>
          );
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`${base} ${active ? "border-brass-400 text-brass-300" : "border-transparent text-cream-50/70 hover:text-cream-50"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Panel sol menü bağlantısı; koyu obsidyen menüde aktif sayfayı şampanya altını ile vurgular. */
export function PanelNavLink({
  href,
  exact = false,
  icon,
  children,
}: {
  href: string;
  exact?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`group flex items-center gap-3 rounded-r-md border-l-2 px-3 py-2 text-sm no-underline transition hover:no-underline ${
          active
            ? "border-gold bg-gold/15 font-semibold text-gold-soft"
            : "border-transparent text-white/75 hover:border-gold/40 hover:bg-white/6 hover:text-white"
        }`}
      >
        {icon ? (
          <span
            className={`shrink-0 transition ${active ? "text-gold" : "text-white/45 group-hover:text-gold/80"}`}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : (
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full transition ${
              active ? "bg-gold" : "bg-white/25 group-hover:bg-gold/70"
            }`}
            aria-hidden="true"
          />
        )}
        <span className="truncate">{children}</span>
      </Link>
    </li>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Panel sol menü bağlantısı; aktif sayfayı otomatik vurgular. */
export function PanelNavLink({
  href,
  exact = false,
  children,
}: {
  href: string;
  exact?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm no-underline transition hover:no-underline ${
          active
            ? "bg-teal-50 font-semibold text-teal-900 ring-1 ring-teal-200/80"
            : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? "bg-teal-600" : "bg-transparent"}`}
          aria-hidden="true"
        />
        <span className="truncate">{children}</span>
      </Link>
    </li>
  );
}

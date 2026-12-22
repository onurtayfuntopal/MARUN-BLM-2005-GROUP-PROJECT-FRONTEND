"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const CHROMELESS_ROUTES = new Set(["/giris", "/kayit"]);

/** Giriş gibi tam ekran sayfalarda üst bar ve alt bilgiyi gizler. */
export function Chrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (CHROMELESS_ROUTES.has(pathname)) {
    return <main className="flex min-h-screen w-full flex-col">{children}</main>;
  }
  return (
    <>
      {header}
      <main className="flex w-full flex-1 flex-col">{children}</main>
      {footer}
    </>
  );
}

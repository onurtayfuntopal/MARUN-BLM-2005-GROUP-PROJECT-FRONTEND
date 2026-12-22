"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type HeaderUser = {
  fullName: string;
  email: string;
  primaryRole: string;
  isCustomer: boolean;
  isStaff: boolean;
  canViewReports: boolean;
};

export function HeaderNav({
  user,
  logoutAction,
}: {
  user: HeaderUser | null;
  logoutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const isSearchActive = pathname.startsWith("/oteller");
  const isResActive = pathname.startsWith("/hesabim/rezervasyonlar") || pathname.startsWith("/rezervasyon");
  const isPanelActive = pathname.startsWith("/panel");

  return (
    <div className="mx-auto flex w-full items-center justify-between gap-4 px-5 py-3 sm:px-6">
      {/* Marka */}
      <Link
        href="/"
        className="group flex items-center gap-3 text-white no-underline hover:no-underline"
      >
        <span
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/45 bg-gold/12 text-xs font-bold tracking-wider text-gold transition group-hover:border-gold group-hover:bg-gold/20"
          aria-hidden="true"
        >
          SH
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-base font-semibold tracking-wide text-white">Sözde Hotel</span>
          <span className="hidden text-[10px] tracking-[0.14em] text-white/45 uppercase sm:block">
            Rezervasyon & Yönetim
          </span>
        </span>
      </Link>

      {/* Sağ Navigasyon & Kullanıcı Menüsü */}
      <nav aria-label="Ana menü" className="flex items-center gap-1.5 sm:gap-2">
        <NavPill href="/oteller" active={isSearchActive} icon={<SearchIcon />}>
          Otel ara
        </NavPill>

        {user?.isCustomer && (
          <NavPill href="/hesabim/rezervasyonlar" active={isResActive} icon={<BookmarkIcon />}>
            Rezervasyonlarım
          </NavPill>
        )}

        {user?.isStaff && (
          <NavPill href="/panel" active={isPanelActive} icon={<GridIcon />}>
            Panel
          </NavPill>
        )}

        <span className="mx-1 hidden h-5 w-px bg-white/15 sm:block" aria-hidden="true" />

        {user ? (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-haspopup="menu"
              aria-label="Kullanıcı menüsü"
              className={`flex items-center gap-2.5 rounded-full border py-1 pr-3 pl-1.5 text-left transition ${
                open
                  ? "border-gold bg-white/12 text-white"
                  : "border-white/15 bg-white/6 text-white/90 hover:border-gold/60 hover:bg-white/10"
              }`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold/20 text-gold ring-1 ring-gold/40">
                <UserIcon />
              </span>
              <span className="hidden flex-col leading-tight md:flex">
                <span className="max-w-[160px] truncate text-xs font-semibold text-white">{user.fullName}</span>
                <span className="text-[10px] text-gold-soft/80">{user.primaryRole}</span>
              </span>
              <ChevronIcon open={open} />
            </button>

            {open && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2.5 w-64 overflow-hidden rounded-xl border border-border-warm bg-surface text-ink shadow-xl ring-1 ring-black/5"
              >
                {/* Kullanıcı Özeti */}
                <div className="border-b border-border-warm bg-row-alt/70 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                  <span className="badge badge-info mt-2">{user.primaryRole}</span>
                </div>

                {/* Menü Linkleri */}
                <div className="py-1.5">
                  <DropdownLink href="/hesabim" onSelect={() => setOpen(false)} icon={<UserIcon />}>
                    Hesabım & Profil
                  </DropdownLink>
                  {user.isCustomer && (
                    <DropdownLink href="/hesabim/rezervasyonlar" onSelect={() => setOpen(false)} icon={<BookmarkIcon />}>
                      Rezervasyonlarım
                    </DropdownLink>
                  )}
                  {user.isStaff && (
                    <DropdownLink href="/panel" onSelect={() => setOpen(false)} icon={<GridIcon />}>
                      Yönetim Paneli
                    </DropdownLink>
                  )}
                  {user.canViewReports && (
                    <DropdownLink href="/panel/raporlar" onSelect={() => setOpen(false)} icon={<ChartIcon />}>
                      Analiz Merkezi
                    </DropdownLink>
                  )}
                </div>

                {/* Çıkış */}
                <div className="border-t border-border-warm p-1.5">
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      role="menuitem"
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-danger transition hover:bg-danger/10"
                    >
                      <LogoutIcon />
                      <span>Çıkış yap</span>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/giris"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-white/85 no-underline transition hover:bg-white/8 hover:text-white hover:no-underline"
            >
              Giriş
            </Link>
            <Link href="/kayit" className="btn btn-gold btn-sm rounded-lg px-3.5 py-1.5">
              Kayıt ol
            </Link>
          </div>
        )}
      </nav>
    </div>
  );
}

function NavPill({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium no-underline transition hover:no-underline ${
        active
          ? "bg-gold/15 text-gold-soft ring-1 ring-gold/35"
          : "text-white/80 hover:bg-white/8 hover:text-white"
      }`}
    >
      <span className={active ? "text-gold" : "text-white/55"} aria-hidden="true">
        {icon}
      </span>
      <span className="hidden sm:inline">{children}</span>
    </Link>
  );
}

function DropdownLink({
  href,
  onSelect,
  icon,
  children,
}: {
  href: string;
  onSelect: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onSelect}
      className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink no-underline transition hover:bg-row-alt hover:text-header hover:no-underline"
    >
      <span className="text-muted" aria-hidden="true">
        {icon}
      </span>
      <span>{children}</span>
    </Link>
  );
}

function UserIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
      />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-3.5 w-3.5 text-white/60 transition-transform ${open ? "rotate-180 text-gold" : ""}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
    </svg>
  );
}

function BookmarkIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9" />
    </svg>
  );
}

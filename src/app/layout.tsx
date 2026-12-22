import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmProvider } from "@/components/confirm";
import { Toaster } from "@/components/toaster";
import { logout } from "@/lib/actions/auth";
import { currentUser, hasRole, isStaff } from "@/lib/auth/session";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sözde Hotel", template: "%s · Sözde Hotel" },
  description: "Sözde Hotel — 5 yıldızlı otel zinciri ve dinamik rezervasyon sistemi",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr">
      <body className="flex min-h-screen flex-col">
        <ConfirmProvider>
          <Header />
          <main className="flex w-full flex-1 flex-col">{children}</main>
          <footer className="border-t border-border-warm bg-surface/60 py-4 text-center text-xs text-muted">
            Sözde Hotel · BLM 2005 grup projesi · Ödemeler simülasyondur
          </footer>
        </ConfirmProvider>
        <Toaster />
      </body>
    </html>
  );
}

async function Header() {
  const user = await currentUser();
  return (
    <header className="border-b border-gold/25 bg-header text-white shadow-sm">
      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
        <Link href="/" className="text-lg font-semibold tracking-wide text-white no-underline hover:no-underline">
          Sözde Hotel
        </Link>
        <nav aria-label="Ana menü" className="flex flex-wrap items-center gap-4 text-sm">
          <Link href="/" className="text-white/85 no-underline transition hover:text-gold hover:no-underline">
            Otel ara
          </Link>
          {user ? (
            <>
              {hasRole(user, "CUSTOMER") && (
                <Link
                  href="/hesabim/rezervasyonlar"
                  className="text-white/85 no-underline transition hover:text-gold hover:no-underline"
                >
                  Rezervasyonlarım
                </Link>
              )}
              {isStaff(user) && (
                <Link
                  href="/panel"
                  className="text-gold-soft no-underline transition hover:text-gold hover:no-underline"
                >
                  Panel
                </Link>
              )}
              <Link
                href="/hesabim"
                title={user.email}
                className="text-white/90 no-underline transition hover:text-gold hover:no-underline"
              >
                {user.fullName}
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="btn btn-sm border border-white/20 bg-white/10 text-white hover:border-gold/60 hover:bg-white/15"
                >
                  Çıkış
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/giris" className="text-white/85 no-underline transition hover:text-gold hover:no-underline">
                Giriş
              </Link>
              <Link href="/kayit" className="btn btn-gold btn-sm">
                Kayıt ol
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

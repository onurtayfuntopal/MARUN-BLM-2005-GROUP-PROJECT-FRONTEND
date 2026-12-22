import type { Metadata } from "next";
import { Chrome } from "@/components/chrome";
import { ConfirmProvider } from "@/components/confirm";
import { HeaderNav, type HeaderUser } from "@/components/header-nav";
import { Toaster } from "@/components/toaster";
import { logout } from "@/lib/actions/auth";
import { currentUser, hasRole, isStaff, staffScopes } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/format";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sözde Hotel", template: "%s · Sözde Hotel" },
  description: "Sözde Hotel — 5 yıldızlı otel zinciri ve dinamik rezervasyon sistemi",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const footer = (
    <footer className="border-t border-border-warm bg-surface/60 py-4 text-center text-xs text-muted">
      Sözde Hotel · BLM 2005 grup projesi · Ödemeler simülasyondur
    </footer>
  );

  return (
    <html lang="tr">
      <body className="flex min-h-screen flex-col">
        <ConfirmProvider>
          <Chrome header={<Header />} footer={footer}>
            {children}
          </Chrome>
        </ConfirmProvider>
        <Toaster />
      </body>
    </html>
  );
}

async function Header() {
  const user = await currentUser();
  let headerUser: HeaderUser | null = null;
  if (user) {
    const scopes = staffScopes(user);
    const hasManager = scopes.hotels.some((h) => h.roles.includes("HOTEL_MANAGER"));
    const primaryRoleKey = user.roles[0]?.role;
    headerUser = {
      fullName: user.fullName,
      email: user.email,
      primaryRole: primaryRoleKey ? (ROLE_LABELS[primaryRoleKey] ?? primaryRoleKey) : "Kullanıcı",
      isCustomer: hasRole(user, "CUSTOMER"),
      isStaff: isStaff(user),
      canViewReports: scopes.superAdmin || scopes.chains.length > 0 || hasManager,
    };
  }

  return (
    <header className="sticky top-0 z-40 border-b border-gold/25 bg-header/95 text-white shadow-sm backdrop-blur-md">
      <HeaderNav user={headerUser} logoutAction={logout} />
    </header>
  );
}

import Link from "next/link";
import { PanelNavLink } from "@/components/panel-nav-link";
import { panelContext } from "@/lib/panel";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const context = await panelContext();
  const managed = context.hotels.filter((h) => context.managedHotelIds.has(h.id));
  const canViewReports = context.superAdmin || context.chains.length > 0 || managed.length > 0;

  return (
    <div className="flex w-full flex-1 flex-col md:flex-row">
      <aside className="w-full shrink-0 border-b border-gold/20 bg-header text-white md:w-64 md:border-r md:border-b-0 lg:w-72">
        <div className="border-b border-white/10 px-5 py-4">
          <Link
            href="/panel"
            className="flex items-center justify-between text-xs font-semibold tracking-[0.18em] text-gold uppercase no-underline hover:text-gold-soft hover:no-underline"
          >
            <span>Yönetim Paneli</span>
            <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
          </Link>
          <p className="mt-1 truncate text-xs text-white/55">{context.user.fullName}</p>
        </div>

        <nav aria-label="Panel menüsü" className="space-y-6 px-3 py-5">
          {context.hotels.length > 0 && (
            <Section title="Resepsiyon">
              <PanelNavLink href="/panel/bugun" exact icon={<CalendarIcon />}>
                Bugün
              </PanelNavLink>
              <PanelNavLink href="/panel/rezervasyonlar" exact icon={<ListIcon />}>
                Rezervasyonlar
              </PanelNavLink>
              <PanelNavLink href="/panel/rezervasyonlar/yeni" exact icon={<PlusIcon />}>
                Yeni rezervasyon
              </PanelNavLink>
              <PanelNavLink href="/panel/misafirler" icon={<UsersIcon />}>
                Misafirler
              </PanelNavLink>
            </Section>
          )}
          {managed.length > 0 && (
            <Section title="Oteller">
              {managed.map((h) => (
                <PanelNavLink key={h.id} href={`/panel/oteller/${h.id}`} icon={<HotelIcon />}>
                  {h.name}
                </PanelNavLink>
              ))}
            </Section>
          )}
          {context.chains.length > 0 && (
            <Section title="Zincirler">
              {context.chains.map((c) => (
                <PanelNavLink key={c.id} href={`/panel/zincirler/${c.id}`} icon={<ChainIcon />}>
                  {c.name}
                </PanelNavLink>
              ))}
            </Section>
          )}
          {canViewReports && (
            <Section title="Analiz">
              <PanelNavLink href="/panel/raporlar" icon={<ChartIcon />}>
                Analiz merkezi
              </PanelNavLink>
            </Section>
          )}
          {context.superAdmin && (
            <Section title="Sistem">
              <PanelNavLink href="/panel/yonetim" icon={<ShieldIcon />}>
                Yönetim
              </PanelNavLink>
            </Section>
          )}
        </nav>
      </aside>

      <div className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.16em] text-gold/75 uppercase">{title}</p>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

function CalendarIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.008v.008H3.75V6.75Zm0 5.25h.008v.008H3.75V12Zm0 5.25h.008v.008H3.75v-.008Z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
    </svg>
  );
}

function HotelIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
    </svg>
  );
}

function ChainIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
    </svg>
  );
}

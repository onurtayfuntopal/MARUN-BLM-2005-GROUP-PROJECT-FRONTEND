import { PanelNavLink } from "@/components/panel-nav-link";
import { panelContext } from "@/lib/panel";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const context = await panelContext();
  const managed = context.hotels.filter((h) => context.managedHotelIds.has(h.id));

  return (
    <div className="grid gap-8 md:grid-cols-[235px_1fr] md:items-start">
      <aside className="card p-4 text-sm md:sticky md:top-6">
        <nav aria-label="Panel menüsü" className="space-y-5">
          {context.hotels.length > 0 && (
            <Section title="Resepsiyon">
              <PanelNavLink href="/panel/bugun" exact>
                Bugün
              </PanelNavLink>
              <PanelNavLink href="/panel/rezervasyonlar" exact>
                Rezervasyonlar
              </PanelNavLink>
              <PanelNavLink href="/panel/rezervasyonlar/yeni" exact>
                Yeni rezervasyon
              </PanelNavLink>
              <PanelNavLink href="/panel/misafirler">Misafirler</PanelNavLink>
            </Section>
          )}
          {managed.length > 0 && (
            <Section title="Oteller">
              {managed.map((h) => (
                <PanelNavLink key={h.id} href={`/panel/oteller/${h.id}`}>
                  {h.name}
                </PanelNavLink>
              ))}
            </Section>
          )}
          {context.chains.length > 0 && (
            <Section title="Zincirler">
              {context.chains.map((c) => (
                <PanelNavLink key={c.id} href={`/panel/zincirler/${c.id}`}>
                  {c.name}
                </PanelNavLink>
              ))}
            </Section>
          )}
          {context.superAdmin && (
            <Section title="Sistem">
              <PanelNavLink href="/panel/yonetim">Yönetim</PanelNavLink>
            </Section>
          )}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{title}</p>
      <ul className="space-y-1">{children}</ul>
    </div>
  );
}

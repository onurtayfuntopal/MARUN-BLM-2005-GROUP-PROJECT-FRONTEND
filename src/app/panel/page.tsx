import Link from "next/link";
import { Badge, Card, PageTitle } from "@/components/ui";
import { ROLE_LABELS } from "@/lib/format";
import { panelContext } from "@/lib/panel";

export const metadata = { title: "Panel" };

export default async function PanelHome() {
  const context = await panelContext();
  return (
    <div className="space-y-6">
      <PageTitle title={`Hoş geldiniz, ${context.user.fullName}`} />

      <Card title="Rolleriniz">
        <ul className="flex flex-wrap gap-2 text-sm">
          {context.user.roles.map((g) => (
            <li key={g.id} className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-gold-soft/70 px-3 py-1 text-header">
              <strong>{ROLE_LABELS[g.role]}</strong>
              {g.hotelName ? <span className="text-muted">· {g.hotelName}</span> : g.chainName ? <span className="text-muted">· {g.chainName}</span> : null}
            </li>
          ))}
        </ul>
      </Card>

      {context.hotels.length > 0 && (
        <Card title="Oteller">
          <ul className="grid gap-4 sm:grid-cols-2">
            {context.hotels.map((h) => (
              <li
                key={h.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-border-warm bg-bg/60 p-4 transition hover:border-gold hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-semibold text-ink">{h.name}</p>
                    <p className="mt-0.5 text-xs text-muted">{h.chainName}</p>
                  </div>
                  <Badge tone="info">{h.chainName}</Badge>
                </div>
                <div className="flex flex-wrap gap-2 border-t border-border-warm/70 pt-3">
                  <Link href={`/panel/bugun?otel=${h.id}`} className="btn btn-secondary btn-sm">
                    Bugün
                  </Link>
                  <Link href={`/panel/rezervasyonlar?otel=${h.id}`} className="btn btn-secondary btn-sm">
                    Rezervasyonlar
                  </Link>
                  {context.managedHotelIds.has(h.id) && (
                    <Link href={`/panel/oteller/${h.id}`} className="btn btn-primary btn-sm">
                      Yönet
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

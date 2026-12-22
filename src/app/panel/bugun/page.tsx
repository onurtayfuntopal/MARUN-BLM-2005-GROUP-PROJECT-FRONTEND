import Link from "next/link";
import { HotelPicker } from "@/components/hotel-picker";
import { FrontDeskButtons } from "@/components/staff-actions";
import { Card, Empty, PageTitle, StatusBadge } from "@/components/ui";
import { api, load, type Schemas } from "@/lib/api/client";
import { addDays, formatDate, todayInTurkey } from "@/lib/format";
import { panelContext, selectHotel } from "@/lib/panel";

export const metadata = { title: "Bugün" };

export default async function TodayPage({ searchParams }: PageProps<"/panel/bugun">) {
  const params = await searchParams;
  const context = await panelContext();
  const hotel = selectHotel(context, params.otel);
  if (!hotel) return <Empty>Resepsiyon işlemi yapabileceğiniz bir otel yok.</Empty>;
  const date = typeof params.tarih === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.tarih) ? params.tarih : todayInTurkey();
  const list = await load(
    (await api()).GET("/api/v1/admin/reports/daily", { params: { query: { hotelId: hotel.id, date } } }),
  );

  return (
    <div className="space-y-6">
      <PageTitle title={`${hotel.name} · ${formatDate(date)}`}>
        <div className="flex flex-wrap items-end gap-3">
          <HotelPicker hotels={context.hotels} selected={hotel.id} action="/panel/bugun" extra={{ tarih: date }} />
          <div className="flex flex-wrap gap-1.5 text-xs">
            <Link href={`/panel/bugun?otel=${hotel.id}&tarih=${addDays(date, -1)}`} className="btn btn-secondary btn-sm">
              ← Önceki gün
            </Link>
            <Link href={`/panel/bugun?otel=${hotel.id}`} className="btn btn-secondary btn-sm">
              Bugün
            </Link>
            <Link href={`/panel/bugun?otel=${hotel.id}&tarih=${addDays(date, 1)}`} className="btn btn-secondary btn-sm">
              Sonraki gün →
            </Link>
          </div>
        </div>
      </PageTitle>

      {/* Günlük özet KPI kartları */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          href="#gelecekler"
          label="Gelecekler"
          value={list.arrivals.length}
          hint="Check-in bekleyen misafirler"
          accent="border-l-emerald-600"
        />
        <KpiCard
          href="#ayrilacaklar"
          label="Ayrılacaklar"
          value={list.departures.length}
          hint="Bugün çıkış yapacak odalar"
          accent="border-l-amber-500"
        />
        <KpiCard
          href="#oteldekiler"
          label="Oteldekiler"
          value={list.inHouse.length}
          hint="Şu an konaklayan misafirler"
          accent="border-l-sky-600"
        />
      </div>

      <List id="gelecekler" title="Gelecekler" testId="arrivals" items={list.arrivals} />
      <List id="ayrilacaklar" title="Ayrılacaklar" testId="departures" items={list.departures} />
      <List id="oteldekiler" title="Oteldekiler" testId="in-house" items={list.inHouse} />
    </div>
  );
}

function KpiCard({
  href,
  label,
  value,
  hint,
  accent,
}: {
  href: string;
  label: string;
  value: number;
  hint: string;
  accent: string;
}) {
  return (
    <a
      href={href}
      className={`card block border-l-4 ${accent} p-4 no-underline transition hover:-translate-y-0.5 hover:shadow-md hover:no-underline`}
    >
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
    </a>
  );
}

function List({
  id,
  title,
  items,
  testId,
}: {
  id: string;
  title: string;
  items: Schemas["ReservationView"][];
  testId: string;
}) {
  return (
    <div id={id} className="scroll-mt-6">
      <Card title={`${title} (${items.length})`}>
        {items.length === 0 ? (
          <Empty>Kayıt yok.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table" data-testid={testId}>
              <thead>
                <tr>
                  <th>Kod</th>
                  <th>Misafir</th>
                  <th>Oda</th>
                  <th>Tarihler</th>
                  <th>Durum</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono whitespace-nowrap">
                      <Link href={`/panel/rezervasyonlar/${r.id}`}>{r.code}</Link>
                    </td>
                    <td>
                      <div className="font-medium text-slate-900">{r.guestName}</div>
                      <div className="text-xs text-slate-500">{r.guestCount} kişi</div>
                    </td>
                    <td>
                      <div className="font-medium text-slate-900">{r.roomNumber ?? "—"}</div>
                      <div className="text-xs text-slate-500">{r.roomTypeName}</div>
                    </td>
                    <td className="whitespace-nowrap">
                      {formatDate(r.checkIn)} – {formatDate(r.checkOut)}
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      <FrontDeskButtons reservation={r} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

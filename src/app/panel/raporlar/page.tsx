import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, Empty, Notice, PageTitle } from "@/components/ui";
import { ApiError, api, call, type Schemas } from "@/lib/api/client";
import { errorMessage } from "@/lib/errors";
import { addDays, formatMoney, formatShortDate, todayInTurkey } from "@/lib/format";
import { panelContext, type PanelHotel } from "@/lib/panel";

export const metadata = { title: "Raporlar" };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;

type NightRow = { night: string; occupiedRooms: number; sellableRooms: number; percent: number };
type HotelSummary = {
  hotel: PanelHotel;
  occupied: number;
  sellable: number;
  avgOccupancy: number;
  charged: number;
  refunded: number;
  net: number;
};

export default async function UnifiedReportsPage({ searchParams }: PageProps<"/panel/raporlar">) {
  const params = await searchParams;
  const context = await panelContext();
  const managedHotels = context.hotels.filter((h) => context.managedHotelIds.has(h.id));
  const canView = context.superAdmin || context.chains.length > 0 || managedHotels.length > 0;
  if (!canView) redirect("/yetkisiz?kod=FORBIDDEN");

  const today = todayInTurkey();
  const monthStart = `${today.slice(0, 7)}-01`;
  const nextMonthDate = new Date(`${monthStart}T00:00:00Z`);
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
  const defaultTo = nextMonthDate.toISOString().slice(0, 10);
  const year = today.slice(0, 4);

  const from = typeof params.from === "string" && DATE.test(params.from) ? params.from : monthStart;
  const to = typeof params.to === "string" && DATE.test(params.to) ? params.to : defaultTo;
  const fromMonth = typeof params.ay1 === "string" && MONTH.test(params.ay1) ? params.ay1 : `${year}-01`;
  const toMonth = typeof params.ay2 === "string" && MONTH.test(params.ay2) ? params.ay2 : `${year}-12`;

  // Kullanıcının rolüne göre varsayılan ve izinli kapsamlar
  const defaultScope = context.superAdmin
    ? "tumu"
    : context.chains.length > 0
      ? `zincir:${context.chains[0].id}`
      : `otel:${managedHotels[0].id}`;

  const rawScope = typeof params.kapsam === "string" ? params.kapsam : defaultScope;

  let selectedScope = defaultScope;
  let targetHotels: PanelHotel[] = [];
  let scopeLabel = "";

  if (rawScope === "tumu" && context.superAdmin) {
    selectedScope = "tumu";
    targetHotels = managedHotels;
    scopeLabel = "Tüm sistem (tüm zincirler ve oteller)";
  } else if (rawScope.startsWith("zincir:")) {
    const chainId = rawScope.slice("zincir:".length);
    const chain = context.chains.find((c) => c.id === chainId);
    if (chain) {
      selectedScope = rawScope;
      targetHotels = managedHotels.filter((h) => h.chainId === chain.id);
      scopeLabel = `${chain.name} (zincir geneli)`;
    }
  } else if (rawScope.startsWith("otel:")) {
    const hotelId = rawScope.slice("otel:".length);
    const hotel = managedHotels.find((h) => h.id === hotelId);
    if (hotel) {
      selectedScope = rawScope;
      targetHotels = [hotel];
      scopeLabel = `${hotel.name} · ${hotel.chainName}`;
    }
  }

  // Geçersiz kapsam parametresi geldiyse varsayılana dön
  if (targetHotels.length === 0) {
    selectedScope = defaultScope;
    if (defaultScope === "tumu") {
      targetHotels = managedHotels;
      scopeLabel = "Tüm sistem (tüm zincirler ve oteller)";
    } else if (defaultScope.startsWith("zincir:")) {
      const chain = context.chains[0];
      targetHotels = managedHotels.filter((h) => h.chainId === chain.id);
      scopeLabel = `${chain.name} (zincir geneli)`;
    } else {
      const hotel = managedHotels[0];
      targetHotels = [hotel];
      scopeLabel = `${hotel.name} · ${hotel.chainName}`;
    }
  }

  const client = await api();
  let problem: string | null = null;
  const hotelSummaries: HotelSummary[] = [];
  const nightMap = new Map<string, { occupied: number; sellable: number }>();
  const allRevenue: Schemas["RevenueLine"][] = [];

  try {
    const results = await Promise.all(
      targetHotels.map(async (hotel) => {
        const [occ, rev] = await Promise.all([
          call(
            client.GET("/api/v1/admin/reports/occupancy", {
              params: { query: { hotelId: hotel.id, from, to } },
            }),
          ),
          call(
            client.GET("/api/v1/admin/reports/revenue", {
              params: { query: { hotelId: hotel.id, from: fromMonth, to: toMonth } },
            }),
          ),
        ]);
        return { hotel, occ, rev };
      }),
    );

    for (const { hotel, occ, rev } of results) {
      let hOcc = 0;
      let hSell = 0;
      for (const n of occ) {
        hOcc += n.occupiedRooms;
        hSell += n.sellableRooms;
        const agg = nightMap.get(n.night) ?? { occupied: 0, sellable: 0 };
        agg.occupied += n.occupiedRooms;
        agg.sellable += n.sellableRooms;
        nightMap.set(n.night, agg);
      }
      let hCharged = 0;
      let hRefunded = 0;
      let hNet = 0;
      for (const l of rev) {
        hCharged += Number(l.charged);
        hRefunded += Number(l.refunded);
        hNet += Number(l.net);
        allRevenue.push(l);
      }
      hotelSummaries.push({
        hotel,
        occupied: hOcc,
        sellable: hSell,
        avgOccupancy: hSell ? Math.round((hOcc / hSell) * 100) : 0,
        charged: hCharged,
        refunded: hRefunded,
        net: hNet,
      });
    }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    problem = errorMessage(error.code, error.detail);
  }

  const occupancy: NightRow[] = [...nightMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([night, v]) => ({
      night,
      occupiedRooms: v.occupied,
      sellableRooms: v.sellable,
      percent: v.sellable ? Math.round((v.occupied / v.sellable) * 100) : 0,
    }));

  allRevenue.sort((a, b) => a.month.localeCompare(b.month) || a.hotelName.localeCompare(b.hotelName, "tr"));

  const totalOccupied = occupancy.reduce((s, n) => s + n.occupiedRooms, 0);
  const totalSellable = occupancy.reduce((s, n) => s + n.sellableRooms, 0);
  const avgOccupancy = totalSellable ? Math.round((totalOccupied / totalSellable) * 100) : 0;

  const totals = allRevenue.reduce(
    (s, l) => ({
      charged: s.charged + Number(l.charged),
      refunded: s.refunded + Number(l.refunded),
      net: s.net + Number(l.net),
    }),
    { charged: 0, refunded: 0, net: 0 },
  );

  const byMonth = new Map<string, number>();
  for (const line of allRevenue) {
    byMonth.set(line.month, (byMonth.get(line.month) ?? 0) + Number(line.net));
  }
  const monthlySeries = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b));
  const maxMonthlyNet = Math.max(...monthlySeries.map(([, v]) => Math.max(0, v)), 1);

  const presetHref = (pFrom: string, pTo: string, pAy1: string, pAy2: string) =>
    `/panel/raporlar?kapsam=${encodeURIComponent(selectedScope)}&from=${pFrom}&to=${pTo}&ay1=${pAy1}&ay2=${pAy2}`;

  const last30From = addDays(today, -30);
  const next30To = addDays(today, 30);

  return (
    <div className="space-y-6">
      <PageTitle title="Raporlar">
        <Badge tone="info">{scopeLabel}</Badge>
      </PageTitle>

      {/* Kapsam ve Tarih Aralığı Filtresi */}
      <form action="/panel/raporlar" method="get" className="card space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
          <label className="field sm:col-span-2 lg:col-span-1">
            <span className="field-label">Kapsam</span>
            <select name="kapsam" defaultValue={selectedScope} className="input">
              {context.superAdmin && <option value="tumu">Tüm sistem (tüm zincirler ve oteller)</option>}
              {context.chains.length > 0 && (
                <optgroup label="Zincirler">
                  {context.chains.map((c) => (
                    <option key={c.id} value={`zincir:${c.id}`}>
                      {c.name} (tüm otelleri)
                    </option>
                  ))}
                </optgroup>
              )}
              {managedHotels.length > 0 && (
                <optgroup label="Oteller">
                  {managedHotels.map((h) => (
                    <option key={h.id} value={`otel:${h.id}`}>
                      {h.name} · {h.chainName}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>

          <label className="field">
            <span className="field-label">Doluluk: başlangıç</span>
            <input type="date" name="from" defaultValue={from} className="input" />
          </label>
          <label className="field">
            <span className="field-label">bitiş (hariç)</span>
            <input type="date" name="to" defaultValue={to} className="input" />
          </label>
          <label className="field">
            <span className="field-label">Gelir: ilk ay</span>
            <input type="month" name="ay1" defaultValue={fromMonth} className="input" />
          </label>
          <label className="field">
            <span className="field-label">son ay</span>
            <input type="month" name="ay2" defaultValue={toMonth} className="input" />
          </label>
          <button type="submit" className="btn btn-primary h-[38px]">
            Raporla
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border-warm/70 pt-3 text-xs">
          <span className="text-muted">Hızlı aralık:</span>
          <Link href={presetHref(monthStart, defaultTo, today.slice(0, 7), today.slice(0, 7))} className="btn btn-secondary btn-sm">
            Bu ay
          </Link>
          <Link href={presetHref(last30From, today, last30From.slice(0, 7), today.slice(0, 7))} className="btn btn-secondary btn-sm">
            Son 30 gün
          </Link>
          <Link href={presetHref(today, next30To, today.slice(0, 7), next30To.slice(0, 7))} className="btn btn-secondary btn-sm">
            Gelecek 30 gün
          </Link>
          <Link href={presetHref(`${year}-01-01`, `${Number(year) + 1}-01-01`, `${year}-01`, `${year}-12`)} className="btn btn-secondary btn-sm">
            {year} yılı
          </Link>
        </div>
      </form>

      {problem && <Notice kind="error">{problem}</Notice>}

      {/* Özet KPI Kartları */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Ortalama doluluk"
          value={totalSellable ? `%${avgOccupancy}` : "—"}
          hint={totalSellable ? `${totalOccupied} / ${totalSellable} oda-gece` : "Veri yok"}
          tone="text-header"
        />
        <SummaryCard
          label="Toplam tahsilat"
          value={formatMoney(totals.charged.toFixed(2))}
          hint={`${fromMonth} – ${toMonth}`}
          tone="text-ink"
        />
        <SummaryCard
          label="Toplam iade"
          value={formatMoney(totals.refunded.toFixed(2))}
          hint="İptal ve değişiklik iadeleri"
          tone="text-danger"
        />
        <SummaryCard
          label="Net gelir"
          value={formatMoney(totals.net.toFixed(2))}
          hint="Tahsilat − iade"
          tone="text-emerald-brand"
        />
      </div>

      {/* Birden fazla otel seçiliyse Otel Bazlı Karşılaştırma */}
      {hotelSummaries.length > 1 && (
        <Card title={`Otel bazlı özet (${hotelSummaries.length} otel)`}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Otel</th>
                  <th>Zincir</th>
                  <th>Doluluk ({from} – {to})</th>
                  <th className="text-right">Tahsilat</th>
                  <th className="text-right">İade</th>
                  <th className="text-right">Net gelir</th>
                  <th className="text-right">Detay</th>
                </tr>
              </thead>
              <tbody>
                {hotelSummaries.map((row) => (
                  <tr key={row.hotel.id}>
                    <td className="font-medium text-ink">{row.hotel.name}</td>
                    <td>
                      <Badge tone="info">{row.hotel.chainName}</Badge>
                    </td>
                    <td>
                      <div className="flex min-w-[140px] items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-row-alt" aria-hidden="true">
                          <div
                            className={`h-full rounded-full ${row.avgOccupancy >= 80 ? "bg-gold" : "bg-emerald-brand"}`}
                            style={{ width: `${Math.min(100, row.avgOccupancy)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-xs font-semibold">%{row.avgOccupancy}</span>
                      </div>
                    </td>
                    <td className="text-right whitespace-nowrap">{formatMoney(row.charged.toFixed(2))}</td>
                    <td className="text-right whitespace-nowrap text-danger">{formatMoney(row.refunded.toFixed(2))}</td>
                    <td className="text-right font-semibold whitespace-nowrap text-emerald-brand">
                      {formatMoney(row.net.toFixed(2))}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <Link
                        href={`/panel/raporlar?kapsam=${encodeURIComponent(`otel:${row.hotel.id}`)}&from=${from}&to=${to}&ay1=${fromMonth}&ay2=${toMonth}`}
                        className="btn btn-secondary btn-sm"
                      >
                        İncele
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Aylık Net Gelir Grafiği */}
      {monthlySeries.length > 0 && (
        <Card title="Aylık net gelir grafiği">
          <div className="space-y-2.5">
            {monthlySeries.map(([month, net]) => {
              const pct = Math.max(0, Math.round((net / maxMonthlyNet) * 100));
              return (
                <div key={month} className="grid grid-cols-[72px_1fr_110px] items-center gap-3 text-sm">
                  <span className="font-mono text-xs text-muted">{month}</span>
                  <div className="h-3 overflow-hidden rounded-full bg-row-alt" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-header to-gold transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-right font-medium text-ink">{formatMoney(net.toFixed(2))}</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Gecelik Doluluk */}
      <Card title={`Doluluk${totalSellable ? ` · ortalama %${avgOccupancy}` : ""}`}>
        {occupancy.length === 0 ? (
          <Empty>Seçilen aralıkta veri yok.</Empty>
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Gece</th>
                  <th>Dolu / satılabilir</th>
                  <th className="w-1/2">Doluluk</th>
                </tr>
              </thead>
              <tbody>
                {occupancy.map((n) => (
                  <tr key={n.night}>
                    <td className="whitespace-nowrap">{formatShortDate(n.night)}</td>
                    <td className="whitespace-nowrap">
                      {n.occupiedRooms} / {n.sellableRooms}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-row-alt" aria-hidden="true">
                          <div
                            className={`h-full rounded-full ${n.percent >= 80 ? "bg-gold" : "bg-emerald-brand"}`}
                            style={{ width: `${Math.min(100, n.percent)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-medium">%{n.percent}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Otel ve Ay Bazında Gelir */}
      <Card title="Gelir dökümü (tahsilat − iade)">
        {allRevenue.length === 0 ? (
          <Empty>Bu aylarda ödeme kaydı yok.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Ay</th>
                  <th>Otel</th>
                  <th className="text-right">Tahsilat</th>
                  <th className="text-right">İade</th>
                  <th className="text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {allRevenue.map((l) => (
                  <tr key={`${l.hotelId}-${l.month}`}>
                    <td className="font-mono text-xs">{l.month}</td>
                    <td className="font-medium text-ink">{l.hotelName}</td>
                    <td className="text-right whitespace-nowrap">{formatMoney(l.charged)}</td>
                    <td className="text-right whitespace-nowrap text-danger">{formatMoney(l.refunded)}</td>
                    <td className="text-right font-semibold whitespace-nowrap text-emerald-brand">{formatMoney(l.net)}</td>
                  </tr>
                ))}
                <tr className="bg-row-alt font-semibold">
                  <td colSpan={2}>Toplam</td>
                  <td className="text-right whitespace-nowrap">{formatMoney(totals.charged.toFixed(2))}</td>
                  <td className="text-right whitespace-nowrap text-danger">{formatMoney(totals.refunded.toFixed(2))}</td>
                  <td className="text-right whitespace-nowrap text-emerald-brand">{formatMoney(totals.net.toFixed(2))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function SummaryCard({ label, value, hint, tone }: { label: string; value: string; hint: string; tone: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium tracking-wide text-muted uppercase">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
      <p className="mt-0.5 text-xs text-muted">{hint}</p>
    </div>
  );
}

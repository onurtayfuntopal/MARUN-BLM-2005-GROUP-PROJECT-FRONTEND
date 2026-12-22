import { Card, Empty, Notice } from "@/components/ui";
import { ApiError, api, call, type Schemas } from "@/lib/api/client";
import { errorMessage } from "@/lib/errors";
import { formatMoney, formatShortDate, todayInTurkey } from "@/lib/format";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;

type Params = Record<string, string | string[] | undefined>;

/** Doluluk (gece gece) ve gelir (otel ve ay bazında) raporları. */
export async function ReportsSection({
  scope,
  params,
  path,
}: {
  scope: { hotelId: string } | { chainId: string };
  params: Params;
  path: string;
}) {
  const today = todayInTurkey();
  const monthStart = `${today.slice(0, 7)}-01`;
  const nextMonth = new Date(`${monthStart}T00:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const from = typeof params.from === "string" && DATE.test(params.from) ? params.from : monthStart;
  const to = typeof params.to === "string" && DATE.test(params.to) ? params.to : nextMonth.toISOString().slice(0, 10);
  const year = today.slice(0, 4);
  const fromMonth = typeof params.ay1 === "string" && MONTH.test(params.ay1) ? params.ay1 : `${year}-01`;
  const toMonth = typeof params.ay2 === "string" && MONTH.test(params.ay2) ? params.ay2 : `${year}-12`;

  const client = await api();
  let occupancy: Schemas["OccupancyNight"][] = [];
  let revenue: Schemas["RevenueLine"][] = [];
  let problem: string | null = null;
  try {
    [occupancy, revenue] = await Promise.all([
      call(client.GET("/api/v1/admin/reports/occupancy", { params: { query: { ...scope, from, to } } })),
      call(client.GET("/api/v1/admin/reports/revenue", { params: { query: { ...scope, from: fromMonth, to: toMonth } } })),
    ]);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    problem = errorMessage(error.code, error.detail);
  }

  const occupied = occupancy.reduce((s, n) => s + n.occupiedRooms, 0);
  const sellable = occupancy.reduce((s, n) => s + n.sellableRooms, 0);
  const avgOccupancy = sellable ? Math.round((occupied / sellable) * 100) : 0;
  const totals = revenue.reduce(
    (s, l) => ({
      charged: s.charged + Number(l.charged),
      refunded: s.refunded + Number(l.refunded),
      net: s.net + Number(l.net),
    }),
    { charged: 0, refunded: 0, net: 0 },
  );

  // Ay bazında toplam net gelir (çubuk grafik için)
  const byMonth = new Map<string, number>();
  for (const line of revenue) {
    byMonth.set(line.month, (byMonth.get(line.month) ?? 0) + Number(line.net));
  }
  const monthlySeries = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b));
  const maxMonthlyNet = Math.max(...monthlySeries.map(([, v]) => Math.max(0, v)), 1);

  return (
    <div className="space-y-6">
      <form action={path} method="get" className="card flex flex-wrap items-end gap-3">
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
          Göster
        </button>
      </form>
      {problem && <Notice kind="error">{problem}</Notice>}

      {/* Özet KPI Kartları */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Ortalama doluluk"
          value={sellable ? `%${avgOccupancy}` : "—"}
          hint={sellable ? `${occupied} / ${sellable} oda-gece` : "Veri yok"}
          tone="text-teal-800"
        />
        <SummaryCard
          label="Toplam tahsilat"
          value={formatMoney(totals.charged.toFixed(2))}
          hint={`${fromMonth} – ${toMonth}`}
          tone="text-slate-900"
        />
        <SummaryCard
          label="Toplam iade"
          value={formatMoney(totals.refunded.toFixed(2))}
          hint="İptal ve değişiklik iadeleri"
          tone="text-rose-700"
        />
        <SummaryCard
          label="Net gelir"
          value={formatMoney(totals.net.toFixed(2))}
          hint="Tahsilat − iade"
          tone="text-emerald-700"
        />
      </div>

      {/* Aylık Gelir Grafiği (saf CSS) */}
      {monthlySeries.length > 0 && (
        <Card title="Aylık net gelir grafiği">
          <div className="space-y-2.5">
            {monthlySeries.map(([month, net]) => {
              const pct = Math.max(0, Math.round((net / maxMonthlyNet) * 100));
              return (
                <div key={month} className="grid grid-cols-[72px_1fr_110px] items-center gap-3 text-sm">
                  <span className="font-mono text-xs text-slate-600">{month}</span>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-right font-medium text-slate-900">{formatMoney(net.toFixed(2))}</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card title={`Doluluk${sellable ? ` · ortalama %${avgOccupancy}` : ""}`}>
        {occupancy.length === 0 ? (
          <Empty>Veri yok.</Empty>
        ) : (
          <div className="max-h-96 overflow-auto">
            <table className="table" data-testid="occupancy">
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
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                          <div
                            className={`h-full rounded-full ${
                              n.percent >= 80 ? "bg-amber-500" : "bg-teal-600"
                            }`}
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

      <Card title="Gelir (tahsilat − iade)">
        {revenue.length === 0 ? (
          <Empty>Bu aylarda ödeme yok.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table" data-testid="revenue">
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
                {revenue.map((l) => (
                  <tr key={`${l.hotelId}-${l.month}`}>
                    <td className="font-mono text-xs">{l.month}</td>
                    <td className="font-medium text-slate-900">{l.hotelName}</td>
                    <td className="text-right whitespace-nowrap">{formatMoney(l.charged)}</td>
                    <td className="text-right whitespace-nowrap text-rose-700">{formatMoney(l.refunded)}</td>
                    <td className="text-right font-semibold whitespace-nowrap text-emerald-800">{formatMoney(l.net)}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold">
                  <td colSpan={2}>Toplam</td>
                  <td className="text-right whitespace-nowrap">{formatMoney(totals.charged.toFixed(2))}</td>
                  <td className="text-right whitespace-nowrap text-rose-700">{formatMoney(totals.refunded.toFixed(2))}</td>
                  <td className="text-right whitespace-nowrap text-emerald-800">{formatMoney(totals.net.toFixed(2))}</td>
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
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

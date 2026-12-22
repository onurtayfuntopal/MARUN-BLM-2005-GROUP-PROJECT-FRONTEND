import type { Schemas } from "@/lib/api/client";
import { formatMoney, formatMultiplier, formatShortDate, RULE_LABELS } from "@/lib/format";

type Night = Schemas["ReservationNight"];
type Adjustment = Schemas["ReservationAdjustment"];

function MultiplierBadge({ value }: { value: string }) {
  const n = Number(value);
  if (n === 1) return <span className="text-slate-400">—</span>;
  const tone = n > 1 ? "badge-warning" : "badge-success";
  return <span className={`badge ${tone}`}>{formatMultiplier(value)}</span>;
}

/** Gece gece taban fiyat ve çarpanlar, ara toplam, sırayla uygulanan indirimler ve toplam. */
export function PriceBreakdown({
  nights,
  subtotal,
  adjustments,
  total,
}: {
  nights: Night[];
  subtotal: string;
  adjustments: Adjustment[];
  total: string;
}) {
  return (
    <div className="space-y-3 text-sm" data-testid="price-breakdown">
      <div className="overflow-x-auto rounded-md border border-border-warm">
        <table className="table">
          <thead>
            <tr>
              <th>Gece</th>
              <th>Taban</th>
              <th>Sezon</th>
              <th>Doluluk</th>
              <th className="text-right">Fiyat</th>
            </tr>
          </thead>
          <tbody>
            {nights.map((n) => (
              <tr key={n.nightDate}>
                <td className="whitespace-nowrap">{formatShortDate(n.nightDate)}</td>
                <td className="whitespace-nowrap text-slate-600">{formatMoney(n.basePrice)}</td>
                <td>
                  <MultiplierBadge value={n.seasonMultiplier} />
                </td>
                <td>
                  <MultiplierBadge value={n.occupancyMultiplier} />
                </td>
                <td className="text-right font-medium whitespace-nowrap">{formatMoney(n.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="space-y-1.5 rounded-md border border-border-warm/70 bg-row-alt/60 p-3">
        <div className="flex justify-between text-muted">
          <dt>Ara toplam ({nights.length} gece)</dt>
          <dd className="font-medium text-ink">{formatMoney(subtotal)}</dd>
        </div>
        {adjustments.map((a) => (
          <div key={a.ruleType} className="flex justify-between text-emerald-brand">
            <dt className="flex items-center gap-1.5">
              <span>{RULE_LABELS[a.ruleType] ?? a.ruleType}</span>
              <span className="badge badge-success">{formatMultiplier(a.multiplier)}</span>
            </dt>
            <dd className="font-medium">{formatMoney(a.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-border-warm pt-2 text-base font-bold text-ink">
          <dt>Toplam</dt>
          <dd className="text-header" data-testid="price-total">
            {formatMoney(total)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

import type { Schemas } from "@/lib/api/client";
import { formatDate, formatInstant, formatMoney, nightsBetween, PAYMENT_LABELS, STATUS_LABELS } from "@/lib/format";
import { Countdown } from "./countdown";
import { PriceBreakdown } from "./price";
import { Badge, Card, StatusBadge } from "./ui";

type Reservation = Schemas["ReservationView"];
type Payment = Schemas["PaymentView"];

const STEPS = [
  { key: "PENDING", label: "Ödeme bekliyor" },
  { key: "CONFIRMED", label: "Onaylandı" },
  { key: "CHECKED_IN", label: "Giriş yapıldı" },
  { key: "CHECKED_OUT", label: "Ayrıldı" },
] as const;

function StatusStepper({ status }: { status: string }) {
  if (status === "CANCELLED" || status === "NO_SHOW") return null;
  const activeIdx = STEPS.findIndex((s) => s.key === status);
  if (activeIdx === -1) return null;

  return (
    <ol aria-label="Rezervasyon aşamaları" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {STEPS.map((step, i) => {
        const done = i < activeIdx;
        const current = i === activeIdx;
        return (
          <li
            key={step.key}
            className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium ${
              current
                ? "border-teal-600 bg-teal-50 text-teal-900"
                : done
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-400"
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                current
                  ? "bg-teal-700 text-white"
                  : done
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-500"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function ReservationSummary({ reservation: r }: { reservation: Reservation }) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Rezervasyon kodu</p>
          <p className="font-mono text-2xl font-bold tracking-tight text-slate-900" data-testid="reservation-code">
            {r.code}
          </p>
        </div>
        <div data-testid="reservation-status">
          <StatusBadge status={r.status} />
        </div>
      </div>

      <StatusStepper status={r.status} />

      <dl className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-4 text-sm sm:grid-cols-3">
        <Item label="Otel" value={r.hotelName} />
        <Item label="Oda tipi" value={r.roomTypeName} />
        <Item label="Oda" value={r.roomNumber ?? "—"} />
        <Item label="Giriş" value={formatDate(r.checkIn)} />
        <Item label="Çıkış" value={formatDate(r.checkOut)} />
        <Item label="Gece / kişi" value={`${nightsBetween(r.checkIn, r.checkOut)} gece, ${r.guestCount} kişi`} />
        <Item label="Misafir" value={r.guestName} />
        <Item label="Toplam" value={formatMoney(r.total)} highlight />
        <Item label="Ödenen (net)" value={formatMoney(r.paid)} />
        {r.actualCheckInAt && <Item label="Gerçek giriş" value={formatInstant(r.actualCheckInAt)} />}
        {r.actualCheckOutAt && <Item label="Gerçek çıkış" value={formatInstant(r.actualCheckOutAt)} />}
      </dl>

      {(r.status === "CANCELLED" || r.status === "NO_SHOW") && (
        <p className="alert alert-info mt-4" data-testid="cancellation-note">
          {r.status === "CANCELLED" ? "Rezervasyon iptal edildi." : "Misafir gelmedi olarak işaretlendi."} Kesinti ve
          iadeler aşağıdaki ödeme listesinde görünür; ödenen net tutar {formatMoney(r.paid)}.
        </p>
      )}
      {r.status === "PENDING" && r.holdExpiresAt && (
        <p className="alert alert-warning mt-4">
          Oda sizin için tutuluyor. Ödeme için kalan süre: <Countdown until={r.holdExpiresAt} />. Süre dolarsa
          rezervasyon iptal edilir.
        </p>
      )}
    </Card>
  );
}

function Item({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={highlight ? "font-bold text-teal-800" : "font-medium text-slate-900"}>{value}</dd>
    </div>
  );
}

export function ReservationPrice({ reservation: r }: { reservation: Reservation }) {
  return (
    <Card title="Fiyat dökümü">
      <PriceBreakdown nights={r.nights} subtotal={r.subtotal} adjustments={r.adjustments} total={r.total} />
    </Card>
  );
}

export function ReservationHistory({ reservation: r, payments }: { reservation: Reservation; payments: Payment[] }) {
  return (
    <Card title="Geçmiş ve ödemeler">
      <ol className="relative space-y-3 border-l-2 border-slate-200 pl-4 text-sm">
        {r.history.map((h, i) => (
          <li key={i} className="relative">
            <span
              className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal-600"
              aria-hidden="true"
            />
            <div className="text-xs text-slate-500">{formatInstant(h.changedAt)}</div>
            <div className="font-medium text-slate-800">
              {h.from ? `${STATUS_LABELS[h.from]} → ` : ""}
              {STATUS_LABELS[h.to]}
            </div>
            {h.note && <div className="text-xs text-slate-600">{h.note}</div>}
          </li>
        ))}
      </ol>

      {payments.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-800">Ödemeler</h3>
          <div className="overflow-x-auto">
            <table className="table" data-testid="payments">
              <thead>
                <tr>
                  <th>Zaman</th>
                  <th>Tür</th>
                  <th>Durum</th>
                  <th className="text-right">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap text-xs text-slate-600">{formatInstant(p.createdAt)}</td>
                    <td>
                      <Badge tone={p.type === "REFUND" ? "info" : "muted"}>{PAYMENT_LABELS[p.type]}</Badge>
                    </td>
                    <td>
                      <Badge tone={p.status === "SUCCEEDED" ? "success" : "error"}>{PAYMENT_LABELS[p.status]}</Badge>
                    </td>
                    <td className="text-right font-medium whitespace-nowrap">{formatMoney(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}

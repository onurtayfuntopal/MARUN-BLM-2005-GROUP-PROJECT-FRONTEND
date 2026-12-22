import Link from "next/link";
import type { Schemas } from "@/lib/api/client";
import { formatDate, formatInstant, formatMoney, nightsBetween, PAYMENT_LABELS, STATUS_LABELS } from "@/lib/format";
import { Countdown } from "./countdown";
import { PriceBreakdown } from "./price";
import { Badge, Card } from "./ui";

type Reservation = Schemas["ReservationView"];
type Payment = Schemas["PaymentView"];

const STEPS = [
  { key: "info", label: "Rezervasyon bilgileri" },
  { key: "payment", label: "Ödeme" },
  { key: "confirmed", label: "Onaylandı" },
  { key: "checked-in", label: "Giriş yapıldı" },
  { key: "checked-out", label: "Ayrıldı" },
] as const;

export type StepKey = (typeof STEPS)[number]["key"];

/** Rezervasyon durumuna karşılık gelen adım; iptal ve gelmeme akışın dışındadır. */
export function stepOf(status: string): StepKey | null {
  switch (status) {
    case "PENDING":
      return "info";
    case "CONFIRMED":
      return "confirmed";
    case "CHECKED_IN":
      return "checked-in";
    case "CHECKED_OUT":
      return "checked-out";
    default:
      return null;
  }
}

/**
 * Rezervasyon adımları. Her adım ayrı bir sayfadır; ödeme bekleyen rezervasyonda ilk iki adım birbirine
 * bağlanır, sonraki adımlara durumu değişince geçilir.
 */
export function ReservationStepper({ id, current, status }: { id: string; current: StepKey; status: string }) {
  const activeIdx = STEPS.findIndex((s) => s.key === current);
  const pending = status === "PENDING";
  const href = (key: StepKey) =>
    pending && key === "info" ? `/rezervasyon/${id}` : pending && key === "payment" ? `/rezervasyon/${id}/odeme` : null;

  return (
    <nav aria-label="Rezervasyon adımları" className="card px-4 py-5 sm:px-8" data-testid="stepper">
      <ol className="flex items-start">
        {STEPS.map((step, i) => {
          const done = i < activeIdx;
          const isCurrent = i === activeIdx;
          const link = href(step.key);
          const circle = `relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition ${
            isCurrent
              ? "bg-header text-gold ring-4 ring-gold/30"
              : done
                ? "bg-emerald-brand text-white"
                : "border border-border-warm bg-row-alt text-muted"
          }`;
          const body = (
            <>
              <span className={circle}>{done ? "✓" : i + 1}</span>
              <span
                className={`mt-2 text-center text-[11px] leading-tight font-medium sm:text-xs ${
                  isCurrent ? "text-header" : done ? "text-emerald-brand" : "text-muted"
                }`}
              >
                {step.label}
              </span>
            </>
          );
          return (
            <li key={step.key} aria-current={isCurrent ? "step" : undefined} className="relative flex-1">
              {i > 0 && (
                <span
                  className={`absolute top-[17px] right-1/2 h-0.5 w-full rounded ${i <= activeIdx ? "bg-gold" : "bg-border-warm"}`}
                  aria-hidden="true"
                />
              )}
              {link && !isCurrent ? (
                <Link href={link} className="relative flex flex-col items-center no-underline hover:no-underline">
                  {body}
                </Link>
              ) : (
                <div className="relative flex flex-col items-center">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Rezervasyonun kimliği, durumu ve konaklama özeti: koyu bir başlık bandı ve altında bilgi ızgarası. */
export function ReservationSummary({ reservation: r }: { reservation: Reservation }) {
  const nights = nightsBetween(r.checkIn, r.checkOut);
  return (
    <section className="overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-header px-6 py-5 text-white">
        <div>
          <p className="text-[11px] font-medium tracking-[0.2em] text-gold/80 uppercase">Rezervasyon kodu</p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-gold" data-testid="reservation-code">
            {r.code}
          </p>
          <p className="mt-1 text-sm text-white/70">
            {r.hotelName} · {r.roomTypeName}
            {r.roomNumber ? ` · Oda ${r.roomNumber}` : ""}
          </p>
        </div>
        <div data-testid="reservation-status" className="rounded-full border border-gold/50 bg-white/10 px-4 py-1.5 text-sm font-semibold text-gold">
          {STATUS_LABELS[r.status] ?? r.status}
        </div>
      </div>
      <div className="h-1 bg-gradient-to-r from-gold via-gold-soft to-gold" aria-hidden="true" />

      <div className="grid gap-px bg-border-warm sm:grid-cols-3">
        <Fact label="Giriş" value={formatDate(r.checkIn)} />
        <Fact label="Çıkış" value={formatDate(r.checkOut)} />
        <Fact label="Konaklama" value={`${nights} gece · ${r.guestCount} kişi`} />
      </div>

      <dl className="grid grid-cols-2 gap-4 p-6 text-sm sm:grid-cols-4">
        <Item label="Misafir" value={r.guestName} />
        <Item label="Toplam" value={formatMoney(r.total)} highlight />
        <Item label="Ödenen (net)" value={formatMoney(r.paid)} />
        <Item label="Oda" value={r.roomNumber ?? "—"} />
        {r.actualCheckInAt && <Item label="Gerçek giriş" value={formatInstant(r.actualCheckInAt)} />}
        {r.actualCheckOutAt && <Item label="Gerçek çıkış" value={formatInstant(r.actualCheckOutAt)} />}
      </dl>

      {(r.status === "CANCELLED" || r.status === "NO_SHOW") && (
        <p className="alert alert-info mx-6 mb-6" data-testid="cancellation-note">
          {r.status === "CANCELLED" ? "Rezervasyon iptal edildi." : "Misafir gelmedi olarak işaretlendi."} Kesinti ve
          iadeler aşağıdaki ödeme listesinde görünür; ödenen net tutar {formatMoney(r.paid)}.
        </p>
      )}
      {r.status === "PENDING" && r.holdExpiresAt && (
        <p className="alert alert-warning mx-6 mb-6">
          Oda sizin için tutuluyor. Ödeme için kalan süre: <Countdown until={r.holdExpiresAt} />. Süre dolarsa
          rezervasyon iptal edilir.
        </p>
      )}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface px-6 py-4">
      <p className="text-[11px] font-medium tracking-wider text-muted uppercase">{label}</p>
      <p className="mt-1 font-serif text-lg font-semibold text-header">{value}</p>
    </div>
  );
}

function Item({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={highlight ? "font-bold text-header" : "font-medium text-ink"}>{value}</dd>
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
      <ol className="relative space-y-3 border-l-2 border-border-warm pl-4 text-sm">
        {r.history.map((h, i) => (
          <li key={i} className="relative">
            <span
              className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-gold"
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

import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PaymentForm } from "@/components/payment-form";
import { ReservationStepper } from "@/components/reservation-view";
import { Countdown } from "@/components/countdown";
import { payByCard } from "@/lib/actions/reservations";
import { api, load } from "@/lib/api/client";
import { formatDate, formatMoney, nightsBetween } from "@/lib/format";

export const metadata = { title: "Ödeme" };

export default async function PaymentStep({ params }: PageProps<"/rezervasyon/[id]/odeme">) {
  const { id } = await params;
  const r = await load((await api()).GET("/api/v1/reservations/{id}", { params: { path: { id } } }));
  if (r.status !== "PENDING") redirect(`/rezervasyon/${id}`);

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href={`/rezervasyon/${id}`}>← Rezervasyon bilgilerine dön</Link>
      </p>
      <ReservationStepper id={id} current="payment" status={r.status} />

      {r.holdExpiresAt && (
        <p className="alert alert-warning">
          Oda sizin için tutuluyor. Ödeme için kalan süre: <Countdown until={r.holdExpiresAt} />.
        </p>
      )}

      <PaymentForm
        action={payByCard.bind(null, id, randomUUID())}
        total={formatMoney(r.total)}
        summary={
          <section className="rounded-2xl border border-border-warm bg-surface p-5 shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-header">Sipariş özeti</h2>
            <p className="mt-1 text-sm text-slate-600">
              {r.hotelName} · {r.roomTypeName}
            </p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Giriş</dt>
                <dd className="font-medium">{formatDate(r.checkIn)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Çıkış</dt>
                <dd className="font-medium">{formatDate(r.checkOut)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Konaklama</dt>
                <dd className="font-medium">
                  {nightsBetween(r.checkIn, r.checkOut)} gece · {r.guestCount} kişi
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-border-warm pt-3">
                <dt className="font-semibold">Toplam</dt>
                <dd className="font-serif text-2xl font-bold text-header">{formatMoney(r.total)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted">
              Bu bir ders projesidir: gerçek ödeme alınmaz, kart bilgileri sunucuya gönderilmez ve saklanmaz.
            </p>
          </section>
        }
      />
    </div>
  );
}

import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ReservationHistory, ReservationPrice, ReservationSummary } from "@/components/reservation-view";
import { Card, Field } from "@/components/ui";
import { cancelReservation, changeStay, pay } from "@/lib/actions/reservations";
import { api, load } from "@/lib/api/client";
import { todayInTurkey, MAX_GUESTS } from "@/lib/format";

export const metadata = { title: "Rezervasyon" };

export default async function ReservationPage({ params }: PageProps<"/rezervasyon/[id]">) {
  const { id } = await params;
  const client = await api();
  const [reservation, payments] = await Promise.all([
    load(client.GET("/api/v1/reservations/{id}", { params: { path: { id } } })),
    load(client.GET("/api/v1/reservations/{id}/payments", { params: { path: { id } } })),
  ]);
  const r = reservation;
  const active = r.status === "PENDING" || r.status === "CONFIRMED";

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href="/hesabim/rezervasyonlar">← Rezervasyonlarım</Link>
      </p>
      <ReservationSummary reservation={r} />

      {r.status === "PENDING" && (
        <Card title="Ödeme (simülasyon)">
          <p className="mb-4 text-sm text-slate-600">
            Bu bir ders projesidir: gerçek ödeme alınmaz ve kart bilgisi istenmez. Sonucu aşağıdan seçerek ödeme
            sağlayıcısının yanıtını taklit edebilirsiniz.
          </p>
          <ActionForm action={pay.bind(null, r.id, randomUUID())} submitLabel="Ödemeyi tamamla" testId="payment-form">
            <fieldset className="space-y-2 text-sm">
              <legend className="field-label mb-1">Simülasyon sonucu</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-teal-300 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50/50">
                  <input type="radio" name="scenario" value="SUCCESS" defaultChecked className="mt-0.5 accent-teal-700" />
                  <div>
                    <div className="font-medium text-slate-900">Başarılı ödeme</div>
                    <div className="text-xs text-slate-500">Ödeme onaylanır, rezervasyon kesinleşir.</div>
                  </div>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-rose-300 has-[:checked]:border-rose-600 has-[:checked]:bg-rose-50/50">
                  <input type="radio" name="scenario" value="DECLINED" className="mt-0.5 accent-rose-700" />
                  <div>
                    <div className="font-medium text-slate-900">Reddedilen ödeme</div>
                    <div className="text-xs text-slate-500">Ödeme reddedilir, rezervasyon beklemede kalır.</div>
                  </div>
                </label>
              </div>
            </fieldset>
          </ActionForm>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ReservationPrice reservation={r} />
        <ReservationHistory reservation={r} payments={payments} />
      </div>

      {active && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Tarih veya kişi sayısı değiştir">
            <p className="mb-3 text-sm text-slate-600">
              Fiyat yeniden hesaplanır. Onaylı rezervasyonda girişe 48 saatten az kaldıysa değişiklik yapılamaz; fiyat
              artarsa fark tahsil, azalırsa iade edilir.
            </p>
            <ActionForm
              action={changeStay.bind(null, r.id, randomUUID())}
              schema="change"
              submitLabel="Değiştir"
              confirm={{
                title: "Konaklama değiştirilsin mi?",
                message: "Fiyat yeni tarih ve kişi sayısına göre yeniden hesaplanır; artarsa fark tahsil, azalırsa iade edilir.",
              }}
            >
              <div className="grid gap-2 sm:grid-cols-3">
                <Field label="Giriş" name="checkIn" type="date" defaultValue={r.checkIn} min={todayInTurkey()} required />
                <Field label="Çıkış" name="checkOut" type="date" defaultValue={r.checkOut} required />
                <Field label="Kişi" name="guests" type="number" min={1} max={MAX_GUESTS} defaultValue={r.guestCount} required />
              </div>
              <input type="hidden" name="scenario" value="SUCCESS" />
            </ActionForm>
          </Card>
          <Card title="İptal">
            <p className="mb-3 text-sm text-slate-600">
              Ödeme bekleyen rezervasyon ücretsiz iptal edilir. Onaylı rezervasyonda girişe 48 saat veya daha fazla
              varsa tam iade yapılır; daha az kaldıysa ilk gecenin ücreti kesilir.
            </p>
            <ActionForm
              action={cancelReservation.bind(null, r.id)}
              submitLabel="Rezervasyonu iptal et"
              variant="danger"
              confirm={{
                title: "Rezervasyon iptal edilsin mi?",
                message: "İptal kuralına göre kesinti uygulanabilir. Bu işlem geri alınamaz.",
              }}
              testId="cancel-form"
            >
              <Field label="İptal nedeni" name="reason" maxLength={500} />
            </ActionForm>
          </Card>
        </div>
      )}
    </div>
  );
}

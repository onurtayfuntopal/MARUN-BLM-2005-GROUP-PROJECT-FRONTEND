import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import {
  ReservationHistory,
  ReservationPrice,
  ReservationStepper,
  ReservationSummary,
  stepOf,
} from "@/components/reservation-view";
import { Card, Field } from "@/components/ui";
import { cancelReservation, changeStay } from "@/lib/actions/reservations";
import { api, load } from "@/lib/api/client";
import { todayInTurkey, MAX_GUESTS } from "@/lib/format";
import { pdfUrl, qrDataUrl } from "@/lib/reservation-pdf";

export const metadata = { title: "Rezervasyon" };

function Banner({ tone, title, children, testId }: { tone: "success" | "gold" | "dark"; title: string; children: React.ReactNode; testId: string }) {
  const style =
    tone === "success"
      ? "border-emerald-brand/25 bg-gradient-to-br from-emerald-brand/12 to-emerald-brand/5"
      : tone === "gold"
        ? "border-gold/40 bg-gradient-to-br from-gold-soft to-white"
        : "border-header bg-gradient-to-br from-header to-hero text-white";
  const badge = tone === "dark" ? "bg-gold text-header" : tone === "gold" ? "bg-gold text-header" : "bg-emerald-brand text-white";
  return (
    <div className={`flex items-start gap-4 rounded-2xl border p-5 ${style}`} data-testid={testId}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl ${badge}`} aria-hidden="true">
        {tone === "success" ? "✓" : tone === "gold" ? "★" : "✦"}
      </span>
      <div>
        <h2 className={`font-serif text-xl font-semibold ${tone === "dark" ? "text-gold" : "text-header"}`}>{title}</h2>
        <p className={`mt-1 text-sm ${tone === "dark" ? "text-white/80" : "text-slate-700"}`}>{children}</p>
      </div>
    </div>
  );
}

export default async function ReservationPage({ params }: PageProps<"/rezervasyon/[id]">) {
  const { id } = await params;
  const client = await api();
  const [reservation, payments] = await Promise.all([
    load(client.GET("/api/v1/reservations/{id}", { params: { path: { id } } })),
    load(client.GET("/api/v1/reservations/{id}/payments", { params: { path: { id } } })),
  ]);
  const r = reservation;
  const active = r.status === "PENDING" || r.status === "CONFIRMED";
  const step = stepOf(r.status);
  const pdf = pdfUrl(r.id);
  const showDocument = r.status === "CONFIRMED" || r.status === "CHECKED_IN";
  const qr = showDocument ? await qrDataUrl(r.code) : "";

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href="/hesabim/rezervasyonlar">← Rezervasyonlarım</Link>
      </p>
      {step && <ReservationStepper id={r.id} current={step} status={r.status} />}

      {r.status === "CONFIRMED" && (
        <Banner tone="success" title="Rezervasyonunuz onaylandı" testId="confirmed-note">
          Ödemeniz alındı. Rezervasyon belgenizi aşağıdan indirebilir, QR kodu girişte kullanabilirsiniz.
        </Banner>
      )}
      {r.status === "CHECKED_IN" && (
        <Banner tone="gold" title={`Hoş geldiniz, ${r.guestName}`} testId="welcome-note">
          {r.hotelName} otelinde konaklamanız başladı{r.roomNumber ? `; odanız ${r.roomNumber}` : ""}. İyi tatiller dileriz.
        </Banner>
      )}
      {r.status === "CHECKED_OUT" && (
        <Banner tone="dark" title="Tatiliniz sona erdi" testId="goodbye-note">
          Bizi tercih ettiğiniz için teşekkür ederiz, sizi yeniden bekleriz. <Link href="/" className="text-gold">Yeni bir tatil planlayın</Link>.
        </Banner>
      )}

      <ReservationSummary reservation={r} />

      {r.status === "PENDING" && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-gold/40 bg-gold-soft/60 p-5">
          <p className="text-sm text-slate-700">Bilgileri kontrol ettiyseniz ödeme adımına geçebilirsiniz.</p>
          <Link href={`/rezervasyon/${r.id}/odeme`} className="btn btn-primary px-6 py-2.5" data-testid="to-payment">
            Ödemeye geç →
          </Link>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_460px]">
        <div className="space-y-6">
          {showDocument && (
            <Card title="Rezervasyon belgesi">
              <div className="flex flex-wrap items-center gap-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="Rezervasyon QR kodu" width={128} height={128} className="rounded-xl border border-border-warm p-1" />
                <div className="min-w-0 flex-1 space-y-3 text-sm text-slate-600">
                  <p>Belgede rezervasyon kodunuz ve QR kod bulunur. QR kodu okutunca bu rezervasyonun sayfası açılır.</p>
                  <a href={pdf} target="_blank" rel="noopener" className="btn btn-gold px-5 py-2.5" data-testid="pdf-link">
                    PDF oluştur
                  </a>
                  <p className="truncate text-xs text-muted">{pdf}</p>
                </div>
              </div>
            </Card>
          )}

          {active && (
            <>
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
            </>
          )}
        </div>

        <div className="space-y-6 lg:sticky lg:top-6">
          <ReservationPrice reservation={r} />
          <ReservationHistory reservation={r} payments={payments} />
        </div>
      </div>
    </div>
  );
}

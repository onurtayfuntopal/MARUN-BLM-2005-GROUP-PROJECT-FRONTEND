import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Gallery } from "@/components/gallery";
import { PriceBreakdown } from "@/components/price";
import { readSearch, SearchForm, searchQuery } from "@/components/search-form";
import { Badge, Field, Hidden, Notice } from "@/components/ui";
import { createReservation } from "@/lib/actions/reservations";
import { ApiError, api, call, load, type Schemas } from "@/lib/api/client";
import { currentUser, hasRole, isStaff } from "@/lib/auth/session";
import { errorMessage } from "@/lib/errors";
import { formatMoney, nightsBetween } from "@/lib/format";
import { schemas } from "@/lib/schemas";

export async function generateMetadata({ params }: PageProps<"/oteller/[id]">): Promise<Metadata> {
  const { id } = await params;
  const detail = await (await api()).GET("/api/v1/hotels/{id}", { params: { path: { id } } });
  return { title: detail.data?.hotel.name ?? "Otel" };
}

export default async function HotelPage({ params, searchParams }: PageProps<"/oteller/[id]">) {
  const { id } = await params;
  const rawParams = await searchParams;
  const values = readSearch(rawParams);
  const selectedRoomTypeId = typeof rawParams.oda === "string" ? rawParams.oda : null;
  const client = await api();
  const [detail, user] = await Promise.all([
    load(client.GET("/api/v1/hotels/{id}", { params: { path: { id } } })),
    currentUser(),
  ]);
  const { hotel } = detail;

  const parsed = schemas.search.safeParse({ ...values, city: hotel.city, guests: values.guests ?? "2" });
  let offers = new Map<string, Schemas["Offer"]>();
  let problem: string | null = null;
  if (parsed.success) {
    const { checkIn, checkOut, guests } = parsed.data;
    try {
      const list = await call(
        client.GET("/api/v1/availability", { params: { query: { hotelId: id, checkIn, checkOut, guests } } }),
      );
      offers = new Map(list.map((o) => [o.roomType.id, o]));
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      problem = errorMessage(error.code, error.detail);
    }
  }

  const backQuery = searchQuery({ ...values, city: hotel.city });
  const here = `/oteller/${id}?${searchQuery(values)}`;
  const customer = hasRole(user, "CUSTOMER");
  const nights = parsed.success ? nightsBetween(parsed.data.checkIn, parsed.data.checkOut) : null;

  const sortedHotelImages = [...detail.images].sort(
    (a, b) => Number(b.cover) - Number(a.cover) || a.sortOrder - b.sortOrder,
  );
  const coverUrl = sortedHotelImages[0]?.url ?? null;

  const minBasePrice =
    detail.roomTypes.length > 0
      ? Math.min(...detail.roomTypes.map((rt) => Number(rt.roomType.basePrice)))
      : null;

  return (
    <div className="flex w-full flex-col">
      {/* Tam Genişlik, Üst Bara Yaslı Fotoğraflı Lüks Otel Hero Şeridi */}
      <section className="relative w-full overflow-hidden border-b border-gold/30 bg-gradient-to-br from-header via-hero to-[#262F3D] pt-8 pb-16 text-white sm:pt-12 sm:pb-20">
        {coverUrl && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- görseller MinIO'dan doğrudan gelir */}
            <img
              src={coverUrl}
              alt={hotel.name}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-header/92 via-header/68 to-header/35"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-header/90 via-transparent to-header/45"
              aria-hidden="true"
            />
          </>
        )}

        <div className="relative z-10 mx-auto w-full max-w-6xl space-y-6 px-5 sm:px-6">
          {/* Şeffaf Cam Geri Dönüş Kutucuğu */}
          <div>
            <Link
              href={`/oteller?${backQuery}`}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-medium text-white no-underline backdrop-blur-md transition hover:border-gold hover:bg-white/15 hover:text-gold-soft hover:no-underline"
            >
              <span aria-hidden="true">←</span>
              <span>{hotel.city} otellerine dön</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-gold/50 bg-header/65 px-3 py-0.5 text-xs font-medium text-gold-soft backdrop-blur-sm">
                  {hotel.chainName}
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-xs text-white/90 backdrop-blur-sm">
                  {hotel.city}
                </span>
                <span
                  className="rounded-full border border-white/15 bg-header/55 px-2.5 py-0.5 text-sm text-gold backdrop-blur-sm"
                  aria-label={`${hotel.starRating} yıldız`}
                >
                  {"★".repeat(hotel.starRating)}
                </span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-xs sm:text-5xl">
                {hotel.name}
              </h1>
              <p className="text-sm text-white/85">
                {hotel.address}, {hotel.city}
                {hotel.phone && ` · ${hotel.phone}`}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-white/90">
                <span className="rounded-lg border border-white/20 bg-header/55 px-3 py-1 backdrop-blur-sm">
                  Giriş {hotel.checkInTime?.slice(0, 5)}
                </span>
                <span className="rounded-lg border border-white/20 bg-header/55 px-3 py-1 backdrop-blur-sm">
                  Çıkış {hotel.checkOutTime?.slice(0, 5)}
                </span>
                <span className="rounded-lg border border-white/20 bg-header/55 px-3 py-1 backdrop-blur-sm">
                  {detail.roomTypes.length} oda tipi
                </span>
              </div>
            </div>

            {minBasePrice !== null && (
              <div className="rounded-xl border border-gold/40 bg-header/70 px-5 py-4 text-right backdrop-blur-md">
                <p className="text-[11px] tracking-wider text-gold-soft/85 uppercase">Gecelik taban</p>
                <p className="mt-0.5 text-3xl font-bold text-white">{formatMoney(minBasePrice.toFixed(2))}</p>
                <p className="text-[11px] text-white/70">başlayan fiyatlarla</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Hero Alt Kenarına Binen Modern Tarih & Kişi Arama Barı */}
      <div className="relative z-20 mx-auto -mt-8 w-full max-w-6xl px-4">
        <SearchForm
          values={{ ...values, city: hotel.city }}
          action={`/oteller/${id}`}
          hideCity
          className="border-gold/35 bg-surface shadow-xl"
        />
        {!parsed.success && (values.checkIn || values.checkOut) && (
          <div className="mt-3">
            <Notice kind="error">{parsed.error.issues.map((i) => i.message).join(" ")}</Notice>
          </div>
        )}
        {problem && (
          <div className="mt-3">
            <Notice kind="error">{problem}</Notice>
          </div>
        )}
      </div>

      {/* Ana İçerik */}
      <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8">
        {/* Oda Tipleri */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border-warm pb-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold uppercase">Konaklama Seçenekleri</p>
              <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-ink">
                Oda tipleri ({detail.roomTypes.length})
              </h2>
            </div>
            <span className="text-xs text-muted">
              {nights && parsed.success
                ? `${nights} gece · ${parsed.data.guests} kişi için dinamik fiyatlar`
                : "Fiyatlar sezon, doluluk ve indirim kurallarına göre hesaplanır"}
            </span>
          </div>

          <div className="space-y-6">
            {detail.roomTypes.map(({ roomType, images }) => {
              const offer = offers.get(roomType.id);
              const selected = selectedRoomTypeId === roomType.id;
              return (
                <div key={roomType.id} id={`oda-${roomType.id}`} className="scroll-mt-24">
                  <article
                    className={`overflow-hidden rounded-2xl border bg-surface shadow-sm transition ${
                      selected
                        ? "border-gold ring-2 ring-gold/75 shadow-lg"
                        : "border-border-warm hover:border-gold hover:shadow-md"
                    }`}
                    data-testid={offer ? `offer-${roomType.name}` : undefined}
                  >
                    <div className="grid md:grid-cols-[310px_1fr] lg:grid-cols-[320px_1fr_260px]">
                      {/* Sol: Tam Boy Oda Fotoğrafı */}
                      <div className="relative bg-header">
                        <Gallery images={images} alt={roomType.name} compact fill />
                        {selected && (
                          <span className="pointer-events-none absolute top-3 left-3 rounded-full border border-gold bg-header/85 px-3 py-1 text-[11px] font-semibold text-gold-soft backdrop-blur-xs">
                            ★ Seçilen oda
                          </span>
                        )}
                      </div>

                      {/* Orta: Oda Bilgileri, Olanaklar & İsteğe Bağlı Fiyat Dökümü */}
                      <div className="flex flex-col justify-between gap-4 p-5 sm:p-6">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="text-2xl font-bold tracking-tight text-ink">{roomType.name}</h3>
                            <Badge tone="muted">En fazla {roomType.capacity} kişi</Badge>
                          </div>

                          {roomType.description && (
                            <p className="text-sm leading-relaxed text-muted">{roomType.description}</p>
                          )}

                          {/* Olanak Rozetleri */}
                          {roomType.amenities.length > 0 && (
                            <ul className="flex flex-wrap gap-1.5 pt-1" aria-label="Oda özellikleri">
                              {roomType.amenities.map((amenity) => (
                                <li
                                  key={amenity}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-bg px-3 py-1 text-xs font-medium text-ink/85"
                                >
                                  <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                                  {amenity}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="space-y-2 pt-2">
                          {offer && (
                            <>
                              <p className="text-xs font-medium text-emerald-brand">
                                ✓ Girişten 48 saat öncesine kadar ücretsiz iptal
                              </p>
                              <details className="pt-1">
                                <summary className="cursor-pointer text-xs font-medium text-muted select-none hover:text-header">
                                  Fiyat dökümünü incele
                                </summary>
                                <div className="mt-3">
                                  <PriceBreakdown
                                    nights={offer.quote.nights}
                                    subtotal={offer.quote.subtotal}
                                    adjustments={offer.quote.adjustments}
                                    total={offer.quote.total}
                                  />
                                </div>
                              </details>
                            </>
                          )}
                          {parsed.success && !offer && !problem && (
                            <p className="text-xs text-muted">
                              Seçili tarihler veya kişi sayısı (<strong>{parsed.data.guests} kişi</strong>) için bu oda
                              tipi müsait değil.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Sağ: Fiyat & Rezervasyon Sütunu */}
                      <div className="flex flex-col justify-between gap-4 border-t border-border-warm bg-row-alt/55 p-5 sm:p-6 md:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l">
                        {offer ? (
                          <>
                            <div className="space-y-2 lg:text-right">
                              <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
                                <Badge tone={offer.freeRooms === 1 ? "warning" : "success"}>
                                  {offer.freeRooms === 1 ? "Son 1 boş oda" : `${offer.freeRooms} boş oda`}
                                </Badge>
                              </div>
                              <div className="pt-1">
                                <p className="text-xs text-muted">
                                  {nights ? `${nights} gece toplam` : "Toplam tutar"}
                                </p>
                                <p className="text-3xl font-bold tracking-tight text-header">
                                  {formatMoney(offer.quote.total)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-muted">
                                  Taban {formatMoney(roomType.basePrice)} / gece
                                </p>
                              </div>
                            </div>

                            <div className="mt-auto flex w-full justify-end">
                              {customer ? (
                                <div className="flex w-full justify-end [&_form]:flex [&_form]:w-full [&_form]:flex-col [&_form]:items-end">
                                  <ActionForm action={createReservation} schema="reserve" submitLabel="Rezervasyon yap">
                                    <Hidden name="roomTypeId" value={roomType.id} />
                                    <Hidden name="checkIn" value={parsed.data!.checkIn} />
                                    <Hidden name="checkOut" value={parsed.data!.checkOut} />
                                    <Hidden name="guests" value={parsed.data!.guests} />
                                    <Hidden name="expectedTotal" value={offer.quote.total} />
                                    {!user?.phone && (
                                      <Field
                                        label="Telefon"
                                        name="phone"
                                        type="tel"
                                        hint="İlk rezervasyonunuz için gerekli."
                                        className="w-full"
                                      />
                                    )}
                                  </ActionForm>
                                </div>
                              ) : isStaff(user) ? (
                                <p className="text-right text-xs text-muted">
                                  Misafir adına rezervasyon için{" "}
                                  <Link href="/panel/rezervasyonlar/yeni" className="font-medium text-emerald-brand">
                                    paneli
                                  </Link>{" "}
                                  kullanın.
                                </p>
                              ) : (
                                <Link href={`/giris?next=${encodeURIComponent(here)}`} className="btn btn-primary">
                                  Rezervasyon için giriş yapın
                                </Link>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="flex h-full flex-col justify-between gap-3 lg:items-end lg:text-right">
                            <div>
                              <p className="text-xs text-muted">Gecelik taban</p>
                              <p className="text-2xl font-bold text-header">{formatMoney(roomType.basePrice)}</p>
                            </div>
                            <Badge tone="muted">Müsait değil</Badge>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

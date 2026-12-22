import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Gallery } from "@/components/gallery";
import { PriceBreakdown } from "@/components/price";
import { readSearch, SearchForm, searchQuery } from "@/components/search-form";
import { Badge, Card, Field, Hidden, Notice } from "@/components/ui";
import { createReservation } from "@/lib/actions/reservations";
import { ApiError, api, call, load, type Schemas } from "@/lib/api/client";
import { currentUser, hasRole, isStaff } from "@/lib/auth/session";
import { errorMessage } from "@/lib/errors";
import { formatMoney } from "@/lib/format";
import { schemas } from "@/lib/schemas";

export async function generateMetadata({ params }: PageProps<"/oteller/[id]">): Promise<Metadata> {
  const { id } = await params;
  const detail = await (await api()).GET("/api/v1/hotels/{id}", { params: { path: { id } } });
  return { title: detail.data?.hotel.name ?? "Otel" };
}

export default async function HotelPage({ params, searchParams }: PageProps<"/oteller/[id]">) {
  const { id } = await params;
  const values = readSearch(await searchParams);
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

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href={`/oteller?${backQuery}`}>← {hotel.city} otelleri</Link>
      </p>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="info">{hotel.chainName}</Badge>
            <span className="text-sm text-amber-500" aria-label={`${hotel.starRating} yıldız`}>
              {"★".repeat(hotel.starRating)}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-slate-600">
            <span className="rounded-md bg-slate-100 px-2.5 py-1">Giriş {hotel.checkInTime?.slice(0, 5)}</span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1">Çıkış {hotel.checkOutTime?.slice(0, 5)}</span>
          </div>
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{hotel.name}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {hotel.address}, {hotel.city}
            {hotel.phone && ` · ${hotel.phone}`}
          </p>
        </div>
      </section>

      <Gallery images={detail.images} alt={hotel.name} />

      <SearchForm values={{ ...values, city: hotel.city }} action={`/oteller/${id}`} hideCity />
      {!parsed.success && (values.checkIn || values.checkOut) && (
        <Notice kind="error">{parsed.error.issues.map((i) => i.message).join(" ")}</Notice>
      )}
      {problem && <Notice kind="error">{problem}</Notice>}

      <div className="space-y-5">
        <h2 className="text-xl font-semibold">Oda tipleri ({detail.roomTypes.length})</h2>
        {detail.roomTypes.map(({ roomType, images }) => {
          const offer = offers.get(roomType.id);
          return (
            <Card key={roomType.id} className="transition hover:border-teal-300">
              <div className="grid gap-5 md:grid-cols-[230px_1fr]">
                <Gallery images={images} alt={roomType.name} compact />
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">{roomType.name}</h3>
                      {roomType.description && <p className="mt-1 text-sm text-slate-600">{roomType.description}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge tone="muted">{roomType.capacity} kişilik</Badge>
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800">
                        Taban {formatMoney(roomType.basePrice)} / gece
                      </span>
                    </div>
                  </div>

                  {roomType.amenities.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5" aria-label="Oda özellikleri">
                      {roomType.amenities.map((amenity) => (
                        <li
                          key={amenity}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-700"
                        >
                          {amenity}
                        </li>
                      ))}
                    </ul>
                  )}

                  {parsed.success && !offer && !problem && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                      Bu tarihlerde veya seçilen kişi sayısı ({parsed.data.guests} kişi) için müsait değil.
                    </div>
                  )}

                  {offer && (
                    <div
                      className="mt-4 grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-[1fr_270px]"
                      data-testid={`offer-${roomType.name}`}
                    >
                      <PriceBreakdown
                        nights={offer.quote.nights}
                        subtotal={offer.quote.subtotal}
                        adjustments={offer.quote.adjustments}
                        total={offer.quote.total}
                      />
                      <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                        <div className="space-y-1">
                          <Badge tone={offer.freeRooms === 1 ? "warning" : "success"}>
                            {offer.freeRooms === 1 ? "Son 1 boş oda" : `${offer.freeRooms} boş oda`}
                          </Badge>
                          <p className="pt-1 text-xs text-slate-500">Toplam tutar</p>
                          <p className="text-2xl font-bold text-teal-800">{formatMoney(offer.quote.total)}</p>
                        </div>

                        {customer ? (
                          <ActionForm action={createReservation} schema="reserve" submitLabel="Rezervasyon yap">
                            <Hidden name="roomTypeId" value={roomType.id} />
                            <Hidden name="checkIn" value={parsed.data!.checkIn} />
                            <Hidden name="checkOut" value={parsed.data!.checkOut} />
                            <Hidden name="guests" value={parsed.data!.guests} />
                            <Hidden name="expectedTotal" value={offer.quote.total} />
                            {!user?.phone && (
                              <Field label="Telefon" name="phone" type="tel" hint="İlk rezervasyonunuz için gerekli." />
                            )}
                          </ActionForm>
                        ) : isStaff(user) ? (
                          <p className="text-sm text-slate-600">
                            Misafir adına rezervasyon için <Link href="/panel/rezervasyonlar/yeni">paneli</Link> kullanın.
                          </p>
                        ) : (
                          <Link href={`/giris?next=${encodeURIComponent(here)}`} className="btn btn-primary w-full">
                            Rezervasyon için giriş yapın
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

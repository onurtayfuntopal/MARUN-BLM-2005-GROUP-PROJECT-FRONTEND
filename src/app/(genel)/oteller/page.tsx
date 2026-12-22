import Link from "next/link";
import { Badge, Empty, Notice, PageTitle } from "@/components/ui";
import { POPULAR_CITIES, readSearch, SearchForm, searchQuery } from "@/components/search-form";
import { ApiError, api, call, type Schemas } from "@/lib/api/client";
import { cities } from "@/lib/cities";
import { errorMessage } from "@/lib/errors";
import { addDays, formatMoney, nightsBetween, todayInTurkey } from "@/lib/format";
import { schemas } from "@/lib/schemas";

export const metadata = { title: "Oteller" };

type Offer = Schemas["Offer"];
type SortKey = "fiyat_artan" | "fiyat_azalan" | "yildiz";

const SORT_OPTIONS: ReadonlyArray<{ key: SortKey; label: string }> = [
  { key: "fiyat_artan", label: "En düşük fiyat" },
  { key: "fiyat_azalan", label: "En yüksek fiyat" },
  { key: "yildiz", label: "Yıldız sayısı" },
];

export default async function HotelsPage({ searchParams }: PageProps<"/oteller">) {
  const rawParams = await searchParams;
  const values = readSearch(rawParams);
  const cityList = await cities();
  const sortParam = typeof rawParams.sirala === "string" ? rawParams.sirala : "fiyat_artan";
  const sort: SortKey =
    sortParam === "fiyat_azalan" || sortParam === "yildiz" ? sortParam : "fiyat_artan";

  if (!values.city) {
    const today = todayInTurkey();
    const defaultCheckIn = addDays(today, 7);
    const defaultCheckOut = addDays(defaultCheckIn, 2);
    return (
      <div className="space-y-6">
        <PageTitle title="Otel ara" />
        <SearchForm values={values} cities={cityList} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">Popüler şehirler:</span>
          {POPULAR_CITIES.map((c) => (
            <Link
              key={c.name}
              href={`/oteller?${searchQuery({
                city: c.name,
                checkIn: defaultCheckIn,
                checkOut: defaultCheckOut,
                guests: "2",
              })}`}
              className="btn btn-secondary btn-sm"
            >
              {c.name}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const parsed = schemas.search.safeParse({ ...values, guests: values.guests ?? "1" });
  let offers: Offer[] | null = null;
  let hotels: Schemas["HotelView"][] = [];
  let problem: string | null = null;
  try {
    const client = await api();
    if (parsed.success) {
      const { city, checkIn, checkOut, guests } = parsed.data;
      offers = await call(client.GET("/api/v1/availability", { params: { query: { city, checkIn, checkOut, guests } } }));
    } else {
      if (values.checkIn || values.checkOut) problem = parsed.error.issues.map((i) => i.message).join(" ");
      hotels = await call(client.GET("/api/v1/hotels", { params: { query: { city: values.city } } }));
    }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    problem = errorMessage(error.code, error.detail);
  }

  const byHotel = new Map<string, { hotel: Offer["hotel"]; offers: Offer[]; minPrice: number }>();
  for (const offer of offers ?? []) {
    const price = Number(offer.quote.total);
    const entry = byHotel.get(offer.hotel.id) ?? { hotel: offer.hotel, offers: [], minPrice: price };
    entry.offers.push(offer);
    if (price < entry.minPrice) entry.minPrice = price;
    byHotel.set(offer.hotel.id, entry);
  }

  for (const entry of byHotel.values()) {
    entry.offers.sort((a, b) =>
      sort === "fiyat_azalan"
        ? Number(b.quote.total) - Number(a.quote.total)
        : Number(a.quote.total) - Number(b.quote.total),
    );
  }

  const groupedHotels = [...byHotel.values()].sort((a, b) => {
    if (sort === "fiyat_azalan") return b.minPrice - a.minPrice;
    if (sort === "yildiz") return b.hotel.starRating - a.hotel.starRating || a.minPrice - b.minPrice;
    return a.minPrice - b.minPrice;
  });

  const query = searchQuery(values);
  const nights = values.checkIn && values.checkOut && parsed.success ? nightsBetween(values.checkIn, values.checkOut) : null;

  return (
    <div className="space-y-6">
      <PageTitle title={`${values.city} otelleri`} />
      <SearchForm values={values} cities={cityList} />
      {problem && <Notice kind="error">{problem}</Notice>}

      {offers !== null &&
        (groupedHotels.length === 0 ? (
          <div className="card space-y-3 py-8 text-center">
            <Empty>Bu tarihlerde ve kişi sayısında müsait oda bulunamadı. Farklı tarih veya kişi sayısı deneyin.</Empty>
            <div className="flex flex-wrap justify-center gap-2">
              {POPULAR_CITIES.filter((c) => c.name.toLowerCase() !== values.city?.toLowerCase()).map((c) => (
                <Link
                  key={c.name}
                  href={`/oteller?${searchQuery({ ...values, city: c.name })}`}
                  className="btn btn-secondary btn-sm"
                >
                  {c.name} otellerine bak
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-slate-600">
                <strong className="text-slate-900">{groupedHotels.length} otel</strong> ·{" "}
                {offers.length} müsait oda tipi
                {nights ? ` · ${nights} gece` : ""}
                {values.guests ? ` · ${values.guests} kişi` : ""}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500">Sırala:</span>
                {SORT_OPTIONS.map((opt) => (
                  <Link
                    key={opt.key}
                    href={`/oteller?${query}&sirala=${opt.key}`}
                    className={`rounded-full px-3 py-1 text-xs font-medium no-underline transition hover:no-underline ${
                      sort === opt.key
                        ? "bg-teal-700 text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </div>

            <ul className="space-y-5" data-testid="offers">
              {groupedHotels.map(({ hotel, offers: hotelOffers, minPrice }) => (
                <li key={hotel.id} className="card space-y-4 transition hover:border-teal-300">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="info">{hotel.chainName}</Badge>
                        <span className="text-sm text-amber-500" aria-label={`${hotel.starRating} yıldız`}>
                          {"★".repeat(hotel.starRating)}
                        </span>
                      </div>
                      <h2 className="text-xl font-semibold">
                        <Link href={`/oteller/${hotel.id}?${query}`} className="text-slate-900 hover:text-teal-800">
                          {hotel.name}
                        </Link>
                      </h2>
                      <p className="text-sm text-slate-500">{hotel.address}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">{nights ? `${nights} gece en düşük` : "En düşük"}</p>
                      <p className="text-xl font-bold text-teal-800">{formatMoney(minPrice.toFixed(2))}</p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Oda tipi</th>
                          <th>Kapasite</th>
                          <th>Müsaitlik</th>
                          <th className="text-right">Toplam ({nights ?? ""} gece)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hotelOffers.map((o) => (
                          <tr key={o.roomType.id}>
                            <td className="font-medium text-slate-900">{o.roomType.name}</td>
                            <td>{o.roomType.capacity} kişi</td>
                            <td>
                              <Badge tone={o.freeRooms === 1 ? "warning" : "success"}>
                                {o.freeRooms === 1 ? "Son 1 oda" : `${o.freeRooms} boş oda`}
                              </Badge>
                            </td>
                            <td className="text-right font-semibold text-slate-900">{formatMoney(o.quote.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500">
                      Giriş {hotel.checkInTime.slice(0, 5)} · Çıkış {hotel.checkOutTime.slice(0, 5)}
                    </span>
                    <Link href={`/oteller/${hotel.id}?${query}`} className="btn btn-primary">
                      Fiyat dökümü ve rezervasyon
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}

      {offers === null &&
        (hotels.length === 0 ? (
          !problem && <Empty>Bu şehirde otel bulunamadı.</Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {hotels.map((h) => (
              <li key={h.id} className="card space-y-2 transition hover:border-teal-300">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="info">{h.chainName}</Badge>
                  <span className="text-sm text-amber-500">{"★".repeat(h.starRating)}</span>
                </div>
                <h2 className="text-lg font-semibold">
                  <Link href={`/oteller/${h.id}`}>{h.name}</Link>
                </h2>
                <p className="text-sm text-slate-500">{h.address}</p>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

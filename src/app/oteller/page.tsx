import Link from "next/link";
import { Badge, Empty, Notice } from "@/components/ui";
import { POPULAR_CITIES, readSearch, SearchForm, searchQuery } from "@/components/search-form";
import { ApiError, api, call, type Schemas } from "@/lib/api/client";
import { cities } from "@/lib/cities";
import { errorMessage } from "@/lib/errors";
import { addDays, formatMoney, nightsBetween, todayInTurkey } from "@/lib/format";
import { schemas } from "@/lib/schemas";

export const metadata = { title: "Otel Ara" };

type Offer = Schemas["Offer"];
type SortKey = "fiyat_artan" | "fiyat_azalan" | "yildiz";

const SORT_OPTIONS: ReadonlyArray<{ key: SortKey; label: string }> = [
  { key: "fiyat_artan", label: "En düşük fiyat" },
  { key: "fiyat_azalan", label: "En yüksek fiyat" },
  { key: "yildiz", label: "Yıldız sayısı" },
];

const BUDGET_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Tümü" },
  { value: "4000", label: "₺4.000 ve altı" },
  { value: "8000", label: "₺8.000 ve altı" },
  { value: "15000", label: "₺15.000 ve altı" },
];

export default async function HotelsPage({ searchParams }: PageProps<"/oteller">) {
  const rawParams = await searchParams;
  const values = readSearch(rawParams);
  const cityList = await cities();

  const today = todayInTurkey();
  const effectiveCheckIn = values.checkIn ?? addDays(today, 7);
  const effectiveCheckOut = values.checkOut ?? addDays(effectiveCheckIn, 2);
  const effectiveGuests = values.guests ?? "2";

  const sortParam = typeof rawParams.sirala === "string" ? rawParams.sirala : "fiyat_artan";
  const sort: SortKey =
    sortParam === "fiyat_azalan" || sortParam === "yildiz" ? sortParam : "fiyat_artan";

  const minStars = typeof rawParams.yildiz === "string" ? Number(rawParams.yildiz) || 0 : 0;
  const chainFilter = typeof rawParams.zincir === "string" ? rawParams.zincir : "";
  const maxBudget = typeof rawParams.butce === "string" ? Number(rawParams.butce) || 0 : 0;

  const isAllCities = !values.city;
  const parsed = schemas.search.safeParse({
    city: values.city ?? POPULAR_CITIES[0].name,
    checkIn: effectiveCheckIn,
    checkOut: effectiveCheckOut,
    guests: effectiveGuests,
  });

  // Otel bulunan şehirler: "Tüm şehirler" araması ve şehir filtresi için (sabit liste yerine gerçek veri).
  let hotelCities: string[] = [];
  try {
    const every = await call((await api()).GET("/api/v1/hotels"));
    hotelCities = [...new Set(every.map((h) => h.city))].sort((a, b) => a.localeCompare(b, "tr"));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }

  let offers: Offer[] | null = null;
  let hotels: Schemas["HotelView"][] = [];
  let problem: string | null = null;
  const coverByHotel = new Map<string, string>();

  try {
    const client = await api();
    if (parsed.success) {
      const { checkIn, checkOut, guests } = parsed.data;
      if (isAllCities) {
        const results = await Promise.allSettled(
          hotelCities.map((city) =>
            call(client.GET("/api/v1/availability", { params: { query: { city, checkIn, checkOut, guests } } })),
          ),
        );
        offers = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      } else {
        offers = await call(
          client.GET("/api/v1/availability", { params: { query: { city: values.city!, checkIn, checkOut, guests } } }),
        );
      }
      const uniqueIds = [...new Set(offers.map((o) => o.hotel.id))];
      const details = await Promise.allSettled(
        uniqueIds.map((id) => call(client.GET("/api/v1/hotels/{id}", { params: { path: { id } } }))),
      );
      for (let i = 0; i < uniqueIds.length; i++) {
        const d = details[i];
        if (d.status === "fulfilled" && d.value.images.length > 0) {
          const sorted = [...d.value.images].sort(
            (a, b) => Number(b.cover) - Number(a.cover) || a.sortOrder - b.sortOrder,
          );
          coverByHotel.set(uniqueIds[i], sorted[0].url);
        }
      }
    } else {
      if (values.checkIn || values.checkOut) problem = parsed.error.issues.map((i) => i.message).join(" ");
      if (values.city) {
        hotels = await call(client.GET("/api/v1/hotels", { params: { query: { city: values.city } } }));
      }
    }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    problem = errorMessage(error.code, error.detail);
  }

  // Mevcut zincirleri dinamik çıkar
  const availableChains = [...new Set((offers ?? []).map((o) => o.hotel.chainName))].sort((a, b) =>
    a.localeCompare(b, "tr"),
  );

  // Filtreleri uygula
  const filteredOffers = (offers ?? []).filter((o) => {
    if (minStars > 0 && o.hotel.starRating !== minStars) return false;
    if (chainFilter && o.hotel.chainName !== chainFilter) return false;
    if (maxBudget > 0 && Number(o.quote.total) > maxBudget) return false;
    return true;
  });

  const byHotel = new Map<string, { hotel: Offer["hotel"]; offers: Offer[]; minPrice: number }>();
  for (const offer of filteredOffers) {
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

  const effectiveSearch = {
    city: values.city,
    checkIn: effectiveCheckIn,
    checkOut: effectiveCheckOut,
    guests: effectiveGuests,
  };
  const baseQuery = searchQuery(effectiveSearch);
  const nights = parsed.success ? nightsBetween(effectiveCheckIn, effectiveCheckOut) : null;

  const buildUrl = (overrides: {
    city?: string;
    sirala?: SortKey;
    yildiz?: number;
    zincir?: string;
    butce?: number;
  }) => {
    const q = new URLSearchParams();
    const c = overrides.city !== undefined ? overrides.city : values.city;
    if (c) q.set("sehir", c);
    q.set("giris", effectiveCheckIn);
    q.set("cikis", effectiveCheckOut);
    q.set("kisi", effectiveGuests);
    const s = overrides.sirala ?? sort;
    if (s !== "fiyat_artan") q.set("sirala", s);
    const y = overrides.yildiz !== undefined ? overrides.yildiz : minStars;
    if (y > 0) q.set("yildiz", String(y));
    const z = overrides.zincir !== undefined ? overrides.zincir : chainFilter;
    if (z) q.set("zincir", z);
    const b = overrides.butce !== undefined ? overrides.butce : maxBudget;
    if (b > 0) q.set("butce", String(b));
    return `/oteller?${q.toString()}`;
  };

  const hasActiveFilters = Boolean(values.city || minStars > 0 || chainFilter || maxBudget > 0);
  const clearHref = `/oteller?giris=${effectiveCheckIn}&cikis=${effectiveCheckOut}&kisi=${effectiveGuests}`;

  return (
    <div className="flex w-full flex-1 flex-col lg:flex-row">
      {/* Sola Yaslı Tam Boy Koyu Obsidyen Filtre Paneli */}
      <aside className="w-full shrink-0 border-b border-gold/20 bg-header text-white lg:w-72 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
            <h2 className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">Filtreler</h2>
          </div>
          {hasActiveFilters && (
            <Link
              href={clearHref}
              className="rounded-md border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-gold-soft no-underline transition hover:border-gold/60 hover:bg-white/15 hover:no-underline"
            >
              Temizle
            </Link>
          )}
        </div>

        <div className="space-y-6 px-3 py-5">
          {/* Şehir Filtresi */}
          <FilterGroup title="Şehir">
            <FilterChip href={buildUrl({ city: "" })} active={!values.city}>
              Tüm şehirler
            </FilterChip>
            {hotelCities.map((name) => (
              <FilterChip
                key={name}
                href={buildUrl({ city: name })}
                active={values.city?.toLowerCase() === name.toLowerCase()}
              >
                {name}
              </FilterChip>
            ))}
          </FilterGroup>

          {/* Yıldız Filtresi */}
          <FilterGroup title="Yıldız derecesi">
            <FilterChip href={buildUrl({ yildiz: 0 })} active={minStars === 0}>
              Tümü
            </FilterChip>
            <FilterChip href={buildUrl({ yildiz: 5 })} active={minStars === 5}>
              <span>5 Yıldız</span>
              <span className="ml-auto text-xs text-gold">★★★★★</span>
            </FilterChip>
            <FilterChip href={buildUrl({ yildiz: 4 })} active={minStars === 4}>
              <span>4 Yıldız</span>
              <span className="ml-auto text-xs text-gold">★★★★</span>
            </FilterChip>
          </FilterGroup>

          {/* Zincir Filtresi */}
          {availableChains.length > 1 && (
            <FilterGroup title="Otel zinciri">
              <FilterChip href={buildUrl({ zincir: "" })} active={!chainFilter}>
                Tüm zincirler
              </FilterChip>
              {availableChains.map((chain) => (
                <FilterChip key={chain} href={buildUrl({ zincir: chain })} active={chainFilter === chain}>
                  {chain}
                </FilterChip>
              ))}
            </FilterGroup>
          )}

          {/* Bütçe Filtresi */}
          <FilterGroup title={nights ? `Toplam bütçe (${nights} gece)` : "Toplam bütçe"}>
            {BUDGET_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value || "all"}
                href={buildUrl({ butce: Number(opt.value) || 0 })}
                active={maxBudget === (Number(opt.value) || 0)}
              >
                {opt.label}
              </FilterChip>
            ))}
          </FilterGroup>
        </div>
      </aside>

      {/* Sağ Ana İçerik */}
      <div className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Başlık & Özet */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">Sözde Hotel</p>
              <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {values.city ? `${values.city} otelleri` : "Tüm oteller"}
              </h1>
            </div>
            {nights && (
              <span className="rounded-full border border-border-warm bg-surface px-3.5 py-1 text-xs font-medium text-muted shadow-xs">
                {nights} gece · {effectiveGuests} kişi
              </span>
            )}
          </div>

          {/* Arama Çubuğu */}
          <SearchForm values={effectiveSearch} cities={cityList} className="shadow-sm" />
          {problem && <Notice kind="error">{problem}</Notice>}

          {/* Sonuçlar */}
          {offers !== null && (
            <div className="space-y-5">
              {/* Sıralama Barı */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-warm bg-surface px-4 py-3 text-sm shadow-xs">
                <p className="text-muted">
                  <strong className="text-ink">{groupedHotels.length} otel</strong> · {filteredOffers.length} müsait
                  oda tipi bulundu
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted">Sırala:</span>
                  {SORT_OPTIONS.map((opt) => (
                    <Link
                      key={opt.key}
                      href={buildUrl({ sirala: opt.key })}
                      className={`rounded-full px-3 py-1 text-xs font-medium no-underline transition hover:no-underline ${
                        sort === opt.key
                          ? "bg-primary text-white shadow-xs"
                          : "border border-border-warm bg-bg text-ink hover:bg-gold-soft/60"
                      }`}
                    >
                      {opt.label}
                    </Link>
                  ))}
                </div>
              </div>

              {groupedHotels.length === 0 ? (
                <div className="card space-y-3 py-12 text-center">
                  <Empty>
                    Seçtiğiniz kriterlerde müsait oda bulunamadı. Filtreleri genişletebilir veya farklı tarih
                    deneyebilirsiniz.
                  </Empty>
                  {hasActiveFilters && (
                    <div>
                      <Link href={clearHref} className="btn btn-secondary btn-sm">
                        Tüm filtreleri temizle
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <ul className="space-y-6" data-testid="offers">
                  {groupedHotels.map(({ hotel, offers: hotelOffers, minPrice }) => {
                    const detailQuery = values.city ? baseQuery : searchQuery({ ...effectiveSearch, city: hotel.city });
                    const coverUrl = coverByHotel.get(hotel.id);
                    return (
                      <li
                        key={hotel.id}
                        className="overflow-hidden rounded-xl border border-border-warm bg-surface shadow-sm transition hover:border-gold hover:shadow-md"
                      >
                        {/* Üst Otel Başlık Şeridi (Kapak görselli veya zarif obsidyen başlık) */}
                        <div className="relative overflow-hidden bg-gradient-to-r from-header via-hero to-[#252E3C] px-5 py-5 text-white">
                          {coverUrl && (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element -- görseller MinIO'dan doğrudan gelir */}
                              <img
                                src={coverUrl}
                                alt={hotel.name}
                                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
                              />
                              <div
                                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-header/95 via-header/75 to-header/55"
                                aria-hidden="true"
                              />
                            </>
                          )}
                          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full border border-gold/45 bg-header/70 px-2.5 py-0.5 text-xs font-medium text-gold-soft">
                                  {hotel.chainName}
                                </span>
                                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs text-white/85">
                                  {hotel.city}
                                </span>
                                <span className="text-sm text-gold" aria-label={`${hotel.starRating} yıldız`}>
                                  {"★".repeat(hotel.starRating)}
                                </span>
                              </div>
                              <h2 className="text-xl font-bold tracking-tight text-white">
                                <Link
                                  href={`/oteller/${hotel.id}?${detailQuery}`}
                                  className="text-white no-underline hover:text-gold-soft hover:no-underline"
                                >
                                  {hotel.name}
                                </Link>
                              </h2>
                              <p className="text-xs text-white/75">{hotel.address}</p>
                            </div>

                            <div className="rounded-lg border border-gold/35 bg-header/75 px-4 py-2.5 text-right backdrop-blur-xs">
                              <p className="text-[11px] text-gold-soft/80">
                                {nights ? `${nights} gece en düşük` : "En düşük"}
                              </p>
                              <p className="text-2xl font-bold tracking-tight text-white">
                                {formatMoney(minPrice.toFixed(2))}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Tıklanabilir Oda Tipleri Listesi */}
                        <div className="p-5">
                          <div className="mb-2 hidden grid-cols-[1.5fr_0.9fr_1fr_1fr_auto] gap-3 px-3 text-[11px] font-semibold tracking-wide text-muted uppercase sm:grid">
                            <span>Oda tipi</span>
                            <span>Kapasite</span>
                            <span>Müsaitlik</span>
                            <span className="text-right">Toplam ({nights ?? ""} gece)</span>
                            <span className="w-16 text-right">Seçim</span>
                          </div>
                          <div className="divide-y divide-border-warm/60 overflow-hidden rounded-lg border border-border-warm/70">
                            {hotelOffers.map((o) => (
                              <Link
                                key={o.roomType.id}
                                href={`/oteller/${hotel.id}?${detailQuery}&oda=${o.roomType.id}#oda-${o.roomType.id}`}
                                className="group grid grid-cols-2 items-center gap-2 bg-surface px-3.5 py-3 text-sm no-underline transition hover:bg-gold-soft/45 hover:no-underline sm:grid-cols-[1.5fr_0.9fr_1fr_1fr_auto] sm:gap-3"
                              >
                                <span className="font-semibold text-ink group-hover:text-header">{o.roomType.name}</span>
                                <span className="text-right text-xs text-muted sm:text-left sm:text-sm">
                                  {o.roomType.capacity} kişi
                                </span>
                                <span>
                                  <Badge tone={o.freeRooms === 1 ? "warning" : "success"}>
                                    {o.freeRooms === 1 ? "Son 1 oda" : `${o.freeRooms} boş oda`}
                                  </Badge>
                                </span>
                                <span className="text-right font-bold text-header">{formatMoney(o.quote.total)}</span>
                                <span className="col-span-2 flex justify-end sm:col-span-1 sm:w-16">
                                  <span className="inline-flex items-center rounded-md border border-border-warm bg-bg px-2.5 py-1 text-xs font-medium text-header transition group-hover:border-primary group-hover:bg-primary group-hover:text-white">
                                    Seç →
                                  </span>
                                </span>
                              </Link>
                            ))}
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-warm/70 pt-4">
                            <span className="text-xs text-muted">
                              Giriş {hotel.checkInTime.slice(0, 5)} · Çıkış {hotel.checkOutTime.slice(0, 5)}
                            </span>
                            <Link href={`/oteller/${hotel.id}?${detailQuery}`} className="btn btn-primary">
                              Fiyat dökümü ve rezervasyon
                            </Link>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {offers === null &&
            (hotels.length === 0 ? (
              !problem && <Empty>Bu şehirde otel bulunamadı.</Empty>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {hotels.map((h) => (
                  <li key={h.id} className="card space-y-2 transition hover:border-gold">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="info">{h.chainName}</Badge>
                      <span className="text-sm text-gold">{"★".repeat(h.starRating)}</span>
                    </div>
                    <h2 className="text-lg font-semibold">
                      <Link href={`/oteller/${h.id}`}>{h.name}</Link>
                    </h2>
                    <p className="text-sm text-muted">{h.address}</p>
                  </li>
                ))}
              </ul>
            ))}
        </div>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.16em] text-gold/75 uppercase">{title}</p>
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2 rounded-r-md border-l-2 px-3 py-2 text-sm no-underline transition hover:no-underline ${
        active
          ? "border-gold bg-gold/15 font-semibold text-gold-soft"
          : "border-transparent text-white/75 hover:border-gold/40 hover:bg-white/6 hover:text-white"
      }`}
    >
      {children}
    </Link>
  );
}

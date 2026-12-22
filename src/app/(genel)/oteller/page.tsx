import Link from "next/link";
import { Badge, Empty, Notice, PageTitle } from "@/components/ui";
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

  let offers: Offer[] | null = null;
  let hotels: Schemas["HotelView"][] = [];
  let problem: string | null = null;

  try {
    const client = await api();
    if (parsed.success) {
      const { checkIn, checkOut, guests } = parsed.data;
      if (isAllCities) {
        const results = await Promise.allSettled(
          POPULAR_CITIES.map((c) =>
            call(client.GET("/api/v1/availability", { params: { query: { city: c.name, checkIn, checkOut, guests } } })),
          ),
        );
        offers = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      } else {
        offers = await call(
          client.GET("/api/v1/availability", { params: { query: { city: values.city!, checkIn, checkOut, guests } } }),
        );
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

  return (
    <div className="space-y-6">
      <PageTitle title={values.city ? `${values.city} otelleri` : "Otel ara"}>
        <span className="text-sm text-muted">
          {nights ? `${nights} gece · ${effectiveGuests} kişi` : ""}
        </span>
      </PageTitle>

      {/* Üst Arama Çubuğu */}
      <SearchForm values={effectiveSearch} cities={cityList} />
      {problem && <Notice kind="error">{problem}</Notice>}

      {/* Gerçek Otel Arama Düzeni: Sol Filtreler + Sağ Sonuçlar */}
      {offers !== null && (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
          {/* Sol Filtre Paneli */}
          <aside className="card space-y-5 p-4 lg:sticky lg:top-20">
            <div className="flex items-center justify-between border-b border-border-warm pb-3">
              <h2 className="text-sm font-semibold tracking-wide text-header uppercase">Filtreler</h2>
              {hasActiveFilters && (
                <Link
                  href={`/oteller?giris=${effectiveCheckIn}&cikis=${effectiveCheckOut}&kisi=${effectiveGuests}`}
                  className="text-xs font-medium text-danger"
                >
                  Temizle
                </Link>
              )}
            </div>

            {/* Şehir Filtresi */}
            <FilterGroup title="Şehir">
              <FilterChip href={buildUrl({ city: "" })} active={!values.city}>
                Tüm şehirler
              </FilterChip>
              {POPULAR_CITIES.map((c) => (
                <FilterChip
                  key={c.name}
                  href={buildUrl({ city: c.name })}
                  active={values.city?.toLowerCase() === c.name.toLowerCase()}
                >
                  {c.name}
                </FilterChip>
              ))}
            </FilterGroup>

            {/* Yıldız Filtresi */}
            <FilterGroup title="Yıldız derecesi">
              <FilterChip href={buildUrl({ yildiz: 0 })} active={minStars === 0}>
                Tümü
              </FilterChip>
              <FilterChip href={buildUrl({ yildiz: 5 })} active={minStars === 5}>
                5 Yıldız (★★★★★)
              </FilterChip>
              <FilterChip href={buildUrl({ yildiz: 4 })} active={minStars === 4}>
                4 Yıldız (★★★★)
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
          </aside>

          {/* Sağ Sonuç Listesi */}
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-warm bg-surface px-4 py-3 text-sm">
              <p className="text-muted">
                <strong className="text-ink">{groupedHotels.length} otel</strong> · {filteredOffers.length} müsait oda
                tipi
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted">Sırala:</span>
                {SORT_OPTIONS.map((opt) => (
                  <Link
                    key={opt.key}
                    href={buildUrl({ sirala: opt.key })}
                    className={`rounded-full px-3 py-1 text-xs font-medium no-underline transition hover:no-underline ${
                      sort === opt.key
                        ? "bg-primary text-white"
                        : "border border-border-warm bg-bg text-ink hover:bg-gold-soft/60"
                    }`}
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </div>

            {groupedHotels.length === 0 ? (
              <div className="card space-y-3 py-10 text-center">
                <Empty>Seçtiğiniz kriterlerde müsait oda bulunamadı. Filtreleri genişletebilir veya farklı tarih deneyebilirsiniz.</Empty>
                {hasActiveFilters && (
                  <div>
                    <Link
                      href={`/oteller?giris=${effectiveCheckIn}&cikis=${effectiveCheckOut}&kisi=${effectiveGuests}`}
                      className="btn btn-secondary btn-sm"
                    >
                      Tüm filtreleri temizle
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <ul className="space-y-5" data-testid="offers">
                {groupedHotels.map(({ hotel, offers: hotelOffers, minPrice }) => {
                  const detailQuery = values.city ? baseQuery : searchQuery({ ...effectiveSearch, city: hotel.city });
                  return (
                    <li key={hotel.id} className="card space-y-4 transition hover:border-gold">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="info">{hotel.chainName}</Badge>
                            <Badge tone="muted">{hotel.city}</Badge>
                            <span className="text-sm text-gold" aria-label={`${hotel.starRating} yıldız`}>
                              {"★".repeat(hotel.starRating)}
                            </span>
                          </div>
                          <h2 className="text-xl font-semibold">
                            <Link
                              href={`/oteller/${hotel.id}?${detailQuery}`}
                              className="text-ink hover:text-emerald-brand"
                            >
                              {hotel.name}
                            </Link>
                          </h2>
                          <p className="text-sm text-muted">{hotel.address}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-muted">{nights ? `${nights} gece en düşük` : "En düşük"}</p>
                          <p className="text-xl font-bold text-header">{formatMoney(minPrice.toFixed(2))}</p>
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
                                <td className="font-medium text-ink">{o.roomType.name}</td>
                                <td>{o.roomType.capacity} kişi</td>
                                <td>
                                  <Badge tone={o.freeRooms === 1 ? "warning" : "success"}>
                                    {o.freeRooms === 1 ? "Son 1 oda" : `${o.freeRooms} boş oda`}
                                  </Badge>
                                </td>
                                <td className="text-right font-semibold text-ink">{formatMoney(o.quote.total)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-warm/70 pt-3">
                        <span className="text-xs text-muted">
                          Giriş {hotel.checkInTime.slice(0, 5)} · Çıkış {hotel.checkOutTime.slice(0, 5)}
                        </span>
                        <Link href={`/oteller/${hotel.id}?${detailQuery}`} className="btn btn-primary">
                          Fiyat dökümü ve rezervasyon
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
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
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</p>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-md px-2.5 py-1.5 text-sm no-underline transition hover:no-underline ${
        active
          ? "bg-gold-soft font-semibold text-header ring-1 ring-gold/50"
          : "text-ink/80 hover:bg-row-alt hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

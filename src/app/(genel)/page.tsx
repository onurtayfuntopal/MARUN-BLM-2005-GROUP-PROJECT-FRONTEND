import Link from "next/link";
import { POPULAR_CITIES, SearchForm, searchQuery } from "@/components/search-form";
import { api, call, type Schemas } from "@/lib/api/client";
import { cities } from "@/lib/cities";
import { addDays, todayInTurkey } from "@/lib/format";

async function loadFeaturedHotels(): Promise<Schemas["HotelView"][]> {
  try {
    const client = await api();
    const results = await Promise.allSettled(
      POPULAR_CITIES.map((c) => call(client.GET("/api/v1/hotels", { params: { query: { city: c.name } } }))),
    );
    const seen = new Set<string>();
    const hotels: Schemas["HotelView"][] = [];
    for (const res of results) {
      if (res.status !== "fulfilled") continue;
      for (const h of res.value) {
        if (!seen.has(h.id)) {
          seen.add(h.id);
          hotels.push(h);
        }
      }
    }
    return hotels;
  } catch {
    return [];
  }
}

export default async function Home() {
  const today = todayInTurkey();
  const defaultCheckIn = addDays(today, 7);
  const defaultCheckOut = addDays(defaultCheckIn, 2);
  const [hotels, cityList] = await Promise.all([loadFeaturedHotels(), cities()]);

  const cityHotelCount = new Map<string, number>();
  for (const h of hotels) {
    cityHotelCount.set(h.city, (cityHotelCount.get(h.city) ?? 0) + 1);
  }

  return (
    <div className="space-y-12">
      {/* Hero + Arama */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-700 px-6 py-12 text-white shadow-md sm:px-10 sm:py-16">
        <div className="relative z-10 max-w-2xl space-y-4">
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-teal-50">
            MARUN Otel Zinciri · Şeffaf Dinamik Fiyatlandırma
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Konaklamanızı şeffaf fiyatlarla planlayın
          </h1>
          <p className="text-base leading-relaxed text-teal-50/90">
            Türkiye&apos;nin önde gelen şehirlerindeki otellerimizde anlık müsaitliği görün; sezon, doluluk ve
            indirimlerin gece gece nasıl hesaplandığını rezervasyondan önce inceleyin.
          </p>
        </div>

        <div className="relative z-10 mt-8">
          <SearchForm values={{}} cities={cityList} className="border-white/20 shadow-lg" />
        </div>
      </section>

      {/* Popüler Şehirler */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">Popüler şehirler</h2>
            <p className="text-sm text-slate-600">Tek tıkla müsait odaları ve güncel fiyatları inceleyin.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR_CITIES.map((city) => {
            const count = cityHotelCount.get(city.name);
            const href = `/oteller?${searchQuery({
              city: city.name,
              checkIn: defaultCheckIn,
              checkOut: defaultCheckOut,
              guests: "2",
            })}`;
            return (
              <Link
                key={city.name}
                href={href}
                className="group card flex flex-col justify-between gap-3 p-5 no-underline transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md hover:no-underline"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-teal-800">{city.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{city.subtitle}</p>
                  </div>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 transition group-hover:bg-teal-700 group-hover:text-white">
                    →
                  </span>
                </div>
                {count !== undefined && (
                  <span className="text-xs font-medium text-teal-800">
                    {count} aktif otel
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Öne Çıkan Oteller */}
      {hotels.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Otellerimiz</h2>
            <p className="text-sm text-slate-600">Zincirlerimizdeki otelleri keşfedin, oda tiplerini karşılaştırın.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {hotels.map((hotel) => {
              const detailHref = `/oteller/${hotel.id}?${searchQuery({
                city: hotel.city,
                checkIn: defaultCheckIn,
                checkOut: defaultCheckOut,
                guests: "2",
              })}`;
              return (
                <article
                  key={hotel.id}
                  className="card flex flex-col justify-between gap-4 transition hover:border-teal-300 hover:shadow-md"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge badge-info">{hotel.chainName}</span>
                      <span className="text-sm font-medium text-amber-500" aria-label={`${hotel.starRating} yıldız`}>
                        {"★".repeat(hotel.starRating)}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold">
                        <Link href={detailHref} className="text-slate-900 hover:text-teal-800">
                          {hotel.name}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {hotel.city} · {hotel.address}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>
                      Giriş {hotel.checkInTime.slice(0, 5)} · Çıkış {hotel.checkOutTime.slice(0, 5)}
                    </span>
                    <Link href={detailHref} className="btn btn-secondary btn-sm">
                      Odaları incele →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Sistem Avantajları */}
      <section className="grid gap-4 md:grid-cols-3">
        <FeatureCard
          badge="Şeffaf Fiyat"
          title="Gece gece fiyat dökümü"
          description="Taban fiyat, sezon ve doluluk çarpanları ile erken rezervasyon, uzun konaklama ve sadakat indirimlerini rezervasyon öncesi net görün."
        />
        <FeatureCard
          badge="Esnek İptal"
          title="48 saat öncesine kadar tam iade"
          description="Onaylı rezervasyonlarınızda giriş saatinden 48 saat öncesine kadar kesintisiz iptal ve tam iade güvencesi."
        />
        <FeatureCard
          badge="Anlık Müsaitlik"
          title="Çifte rezervasyona karşı koruma"
          description="Ödeme sürecinde odanız 15 dakika boyunca sizin için kilitlenir; onaylandığında anında oda atamanız kesinleşir."
        />
      </section>
    </div>
  );
}

function FeatureCard({ badge, title, description }: { badge: string; title: string; description: string }) {
  return (
    <div className="card space-y-2 bg-white/80">
      <span className="badge badge-success">{badge}</span>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="text-sm leading-relaxed text-slate-600">{description}</p>
    </div>
  );
}

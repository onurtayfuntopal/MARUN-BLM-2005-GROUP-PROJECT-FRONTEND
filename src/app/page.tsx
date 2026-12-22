import Link from "next/link";
import istanbulImg from "@/assets/cities/istanbul.jpg";
import izmirImg from "@/assets/cities/izmir.jpg";
import muglaImg from "@/assets/cities/mugla.jpg";
import { HeroSlider } from "@/components/hero-slider";
import { POPULAR_CITIES, SearchForm, searchQuery } from "@/components/search-form";
import { api, call, type Schemas } from "@/lib/api/client";
import { cities } from "@/lib/cities";
import { addDays, todayInTurkey } from "@/lib/format";

const FEATURED_CITIES = [
  { name: "İstanbul", subtitle: "Boğaz · Beyoğlu · Şehir & İş", image: istanbulImg.src },
  { name: "İzmir", subtitle: "Kordon · Alsancak · Ege Kıyısı", image: izmirImg.src },
  { name: "Muğla", subtitle: "Bodrum · Turkuaz Koylar & Tatil", image: muglaImg.src },
] as const;

type FeaturedHotel = { hotel: Schemas["HotelView"]; coverUrl: string | null };

async function loadFeaturedHotels(): Promise<FeaturedHotel[]> {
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
    const details = await Promise.allSettled(
      hotels.map((h) => call(client.GET("/api/v1/hotels/{id}", { params: { path: { id: h.id } } }))),
    );
    return hotels.map((hotel, i) => {
      const detail = details[i];
      let coverUrl: string | null = null;
      if (detail.status === "fulfilled" && detail.value.images.length > 0) {
        const sorted = [...detail.value.images].sort(
          (a, b) => Number(b.cover) - Number(a.cover) || a.sortOrder - b.sortOrder,
        );
        coverUrl = sorted[0].url;
      }
      return { hotel, coverUrl };
    });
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
  for (const { hotel: h } of hotels) {
    cityHotelCount.set(h.city, (cityHotelCount.get(h.city) ?? 0) + 1);
  }

  return (
    <div className="flex w-full flex-col">
      {/* Tam Genişlik, Üst Bara Yaslı Hero + Slider + Arama */}
      <HeroSlider>
        <div className="max-w-2xl space-y-3">
          <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-xs sm:text-5xl">
            Konaklamanızı şeffaf fiyatlarla planlayın
          </h1>
          <p className="text-base leading-relaxed text-white/85 sm:text-lg">
            Türkiye&apos;nin önde gelen şehirlerindeki otellerimizde anlık müsaitliği görün; sezon, doluluk ve
            indirimlerin gece gece nasıl hesaplandığını rezervasyondan önce inceleyin.
          </p>
        </div>

        <div className="mt-8">
          <SearchForm values={{}} cities={cityList} className="border-gold/35 bg-surface/95 shadow-2xl backdrop-blur-sm" />
        </div>
      </HeroSlider>

      {/* Alt Bölümler (Ortalı Konteyner) */}
      <div className="mx-auto w-full max-w-6xl space-y-12 px-4 py-12">
        {/* Popüler Şehirler (3 Fotoğraflı Kart) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold">Popüler şehirler</h2>
              <p className="text-sm text-muted">Tek tıkla müsait odaları ve güncel fiyatları inceleyin.</p>
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {FEATURED_CITIES.map((city) => {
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
                  className="group relative flex h-60 flex-col justify-between overflow-hidden rounded-xl border border-border-warm bg-header p-5 text-white no-underline shadow-sm transition hover:-translate-y-1 hover:border-gold hover:shadow-xl hover:no-underline"
                >
                  {/* Arka Plan Şehir Fotoğrafı */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- statik paketlenen şehir görseli */}
                  <img
                    src={city.image}
                    alt={city.name}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover transition duration-500 ease-out group-hover:scale-105"
                  />
                  {/* Okunabilirlik Gradyanı */}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-header/92 via-header/40 to-header/20"
                    aria-hidden="true"
                  />

                  {/* Üst Rozet */}
                  <div className="relative z-10 flex items-center justify-end">
                    {count !== undefined && (
                      <span className="rounded-full border border-gold/45 bg-header/65 px-3 py-1 text-xs font-medium text-gold-soft backdrop-blur-sm">
                        {count} aktif otel
                      </span>
                    )}
                  </div>

                  {/* Alt Başlık ve Ok */}
                  <div className="relative z-10 flex items-end justify-between gap-3">
                    <div>
                      <h3 className="text-2xl font-bold tracking-tight text-white">{city.name}</h3>
                      <p className="mt-0.5 text-xs text-white/80">{city.subtitle}</p>
                    </div>
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-header/60 text-gold backdrop-blur-sm transition group-hover:border-gold group-hover:bg-gold group-hover:text-header">
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Öne Çıkan Oteller (Tam Tıklanabilir Fotoğraflı Kartlar) */}
        {hotels.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold">Otellerimiz</h2>
              <p className="text-sm text-muted">Zincirlerimizdeki otelleri keşfedin, oda tiplerini karşılaştırın.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {hotels.map(({ hotel, coverUrl }) => {
                const detailHref = `/oteller/${hotel.id}?${searchQuery({
                  city: hotel.city,
                  checkIn: defaultCheckIn,
                  checkOut: defaultCheckOut,
                  guests: "2",
                })}`;
                return (
                  <Link
                    key={hotel.id}
                    href={detailHref}
                    className="group relative flex h-64 flex-col justify-between overflow-hidden rounded-xl border border-border-warm bg-gradient-to-br from-header via-hero to-[#262F3D] p-5 text-white no-underline shadow-sm transition hover:-translate-y-1 hover:border-gold hover:shadow-xl hover:no-underline"
                  >
                    {/* Otel Kapak Fotoğrafı (varsa arka planda tam boy) */}
                    {coverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- görseller MinIO'dan doğrudan gelir
                      <img
                        src={coverUrl}
                        alt={hotel.name}
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover transition duration-500 ease-out group-hover:scale-105"
                      />
                    )}
                    {/* Okunabilirlik Gradyanı */}
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-header/95 via-header/45 to-header/25"
                      aria-hidden="true"
                    />

                    {/* Üst Satır: Zincir Rozeti & Yıldızlar */}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-gold/45 bg-header/65 px-3 py-1 text-xs font-medium text-gold-soft backdrop-blur-sm">
                        {hotel.chainName}
                      </span>
                      <span
                        className="rounded-full border border-white/15 bg-header/60 px-2.5 py-0.5 text-sm font-medium text-gold backdrop-blur-sm"
                        aria-label={`${hotel.starRating} yıldız`}
                      >
                        {"★".repeat(hotel.starRating)}
                      </span>
                    </div>

                    {/* Alt Satır: Otel Bilgileri & Ok */}
                    <div className="relative z-10 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="truncate text-2xl font-bold tracking-tight text-white">{hotel.name}</h3>
                        <p className="mt-0.5 truncate text-xs text-white/80">
                          {hotel.city} · {hotel.address}
                        </p>
                        <p className="mt-2 text-[11px] text-gold-soft/85">
                          Giriş {hotel.checkInTime.slice(0, 5)} · Çıkış {hotel.checkOutTime.slice(0, 5)}
                        </p>
                      </div>
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-header/60 text-gold backdrop-blur-sm transition group-hover:border-gold group-hover:bg-gold group-hover:text-header">
                        →
                      </span>
                    </div>
                  </Link>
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
    </div>
  );
}

function FeatureCard({ badge, title, description }: { badge: string; title: string; description: string }) {
  return (
    <div className="card space-y-2 bg-surface/90">
      <span className="badge badge-success">{badge}</span>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm leading-relaxed text-muted">{description}</p>
    </div>
  );
}

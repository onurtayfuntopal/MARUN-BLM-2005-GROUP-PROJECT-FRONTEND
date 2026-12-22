"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import slide1 from "@/assets/auth/slide-1.jpg";
import slide2 from "@/assets/auth/slide-2.jpg";
import slide3 from "@/assets/auth/slide-3.jpg";

const SLIDES = [
  {
    src: slide1.src,
    location: "Lale Taksim · İstanbul",
    title: "Şehir manzaralı seçkin odalar",
    description: "Beyoğlu'nun kalbinde modern tasarım, dingin konfor ve şeffaf dinamik fiyatlandırma.",
  },
  {
    src: slide2.src,
    location: "Sözde Hotel · 5 Yıldızlı Deneyim",
    title: "Zarafetle tasarlanmış ağırlama",
    description: "İlk adımdan check-out anına kadar her ayrıntısı düşünülmüş lüks konaklama deneyimi.",
  },
  {
    src: slide3.src,
    location: "Martı Bodrum · Muğla",
    title: "Ege'ye açılan gün batımı terasları",
    description: "Turkuaz koylar, sonsuzluk havuzu ve dört mevsim ayrıcalıklı tatil seçenekleri.",
  },
] as const;

export function AuthSlider() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  const current = SLIDES[index];

  return (
    <div className="relative hidden min-h-screen overflow-hidden bg-header text-white lg:flex lg:flex-col lg:justify-between">
      {/* Arka Plan Fotoğrafları (Yumuşak Crossfade) */}
      {SLIDES.map((slide, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- statik olarak paketlenen yerel görsel
        <img
          key={slide.location}
          src={slide.src}
          alt={slide.title}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
            i === index ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}

      {/* Koyu Obsidyen Gradyan Katmanı */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-header/95 via-header/35 to-header/70"
        aria-hidden="true"
      />

      {/* Üst Marka */}
      <div className="relative z-10 flex items-center justify-between p-8">
        <Link
          href="/"
          className="group flex items-center gap-3 text-white no-underline hover:no-underline"
        >
          <span
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-gold/50 bg-header/70 text-xs font-bold tracking-wider text-gold backdrop-blur-xs transition group-hover:border-gold"
            aria-hidden="true"
          >
            SH
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-semibold tracking-wide text-white">Sözde Hotel</span>
            <span className="text-[10px] tracking-[0.16em] text-gold-soft/80 uppercase">
              Rezervasyon & Yönetim
            </span>
          </span>
        </Link>
      </div>

      {/* Alt İçerik ve Slider Kontrolleri */}
      <div className="relative z-10 space-y-6 p-8 xl:p-12">
        <div className="max-w-lg space-y-2.5">
          <span className="inline-flex items-center rounded-full border border-gold/45 bg-header/60 px-3 py-1 text-xs font-medium tracking-wide text-gold-soft backdrop-blur-xs">
            {current.location}
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-white">{current.title}</h2>
          <p className="text-sm leading-relaxed text-white/80">{current.description}</p>
        </div>

        <div className="flex items-center justify-between">
          {/* Nokta Göstergeleri */}
          <div className="flex items-center gap-2" role="tablist" aria-label="Otel görselleri">
            {SLIDES.map((slide, i) => (
              <button
                key={slide.location}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`${i + 1}. fotoğraf: ${slide.location}`}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all ${
                  i === index ? "w-8 bg-gold" : "w-2 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>

          {/* Önceki / Sonraki */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length)}
              aria-label="Önceki fotoğraf"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-header/50 text-white backdrop-blur-xs transition hover:border-gold hover:text-gold"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % SLIDES.length)}
              aria-label="Sonraki fotoğraf"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-header/50 text-white backdrop-blur-xs transition hover:border-gold hover:text-gold"
            >
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState, type ReactNode } from "react";
import slide1 from "@/assets/auth/slide-1.jpg";
import slide2 from "@/assets/auth/slide-2.jpg";
import slide3 from "@/assets/auth/slide-3.jpg";

const HERO_SLIDES = [
  { src: slide1.src, label: "Lale Taksim · İstanbul" },
  { src: slide2.src, label: "Sözde Hotel · Grand Lobi" },
  { src: slide3.src, label: "Martı Bodrum · Muğla" },
] as const;

/** Ana sayfa tam ekran genişlikte, üst bara yaslı lüks otel slider'ı; içerik ön planda kalır. */
export function HeroSlider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="relative w-full overflow-hidden border-b border-gold/30 bg-header py-14 text-white shadow-md sm:py-20 lg:py-24">
      {/* Arka Plan Slider Fotoğrafları */}
      {HERO_SLIDES.map((slide, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- statik paketlenen yerel görsel
        <img
          key={slide.label}
          src={slide.src}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-all duration-1000 ease-out ${
            i === index ? "scale-100 opacity-100" : "scale-105 opacity-0"
          }`}
        />
      ))}

      {/* Okunabilirlik İçin Koyu Obsidyen Cam Gradyanı */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-header/90 via-header/72 to-header/50"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-header/85 via-transparent to-header/40"
        aria-hidden="true"
      />

      {/* Ortalı İçerik Alanı */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="inline-flex items-center rounded-full border border-gold/45 bg-header/60 px-3.5 py-1 text-xs font-medium tracking-wide text-gold-soft backdrop-blur-sm">
            Sözde Hotel · Şeffaf Dinamik Fiyatlandırma
          </span>
          <span className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-header/55 px-3 py-1 text-[11px] font-medium text-white/85 backdrop-blur-sm sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
            {HERO_SLIDES[index].label}
          </span>
        </div>

        {/* Ön Plan İçerik (Başlık + Arama Formu) */}
        <div>{children}</div>

        {/* Alt Slider Göstergeleri */}
        <div className="mt-8 flex items-center justify-end gap-2" role="tablist" aria-label="Hero görselleri">
          {HERO_SLIDES.map((slide, i) => (
            <button
              key={slide.label}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`${i + 1}. görsel: ${slide.label}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-8 bg-gold" : "w-2 bg-white/40 hover:bg-white/75"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

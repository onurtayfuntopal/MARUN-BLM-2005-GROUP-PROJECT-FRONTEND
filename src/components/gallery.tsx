"use client";

import { useEffect, useState } from "react";
import type { Schemas } from "@/lib/api/client";

type Image = Schemas["MediaImage"];

/** Otel ve oda tipi görsel galerisi; tıklandığında tam ekran büyütme (lightbox) açılır. */
export function Gallery({
  images,
  alt,
  compact,
  fill,
}: {
  images: Image[];
  alt: string;
  compact?: boolean;
  fill?: boolean;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const sorted = [...images].sort((a, b) => Number(b.cover) - Number(a.cover) || a.sortOrder - b.sortOrder);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      else if (e.key === "ArrowRight") setActiveIndex((i) => (i === null ? null : (i + 1) % sorted.length));
      else if (e.key === "ArrowLeft") setActiveIndex((i) => (i === null ? null : (i - 1 + sorted.length) % sorted.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, sorted.length]);

  if (sorted.length === 0) {
    if (!compact) return null;
    return (
      <div
        className={`flex w-full flex-col items-center justify-center bg-gradient-to-br from-header via-hero to-[#273140] text-xs text-white/50 ${
          fill ? "min-h-[210px] h-full" : "h-40 rounded-lg border border-dashed border-border-warm"
        }`}
        aria-hidden="true"
      >
        <svg className="mb-1.5 h-7 w-7 text-gold/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.4}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z"
          />
        </svg>
        <span>Görsel henüz eklenmedi</span>
      </div>
    );
  }

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setActiveIndex(0)}
          className={`group relative block w-full overflow-hidden text-left focus:ring-2 focus:ring-gold focus:outline-none ${
            fill ? "min-h-[210px] h-full" : "h-40 rounded-lg"
          }`}
          aria-label={`${alt} görselini büyüt`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- görseller MinIO'dan doğrudan gelir */}
          <img
            src={sorted[0].url}
            alt={alt}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <span className="absolute right-2.5 bottom-2.5 rounded-full border border-white/20 bg-header/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
            {sorted.length > 1 ? `+${sorted.length - 1} görsel` : "Büyüt"}
          </span>
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {sorted.slice(0, 4).map((image, i) => {
            const isLastWithMore = i === 3 && sorted.length > 4;
            return (
              <button
                key={image.id}
                type="button"
                onClick={() => setActiveIndex(i)}
                className={`group relative overflow-hidden rounded-lg focus:ring-2 focus:ring-gold focus:outline-none ${
                  i === 0 ? "col-span-2 row-span-2 h-64 sm:h-80" : "h-32 sm:h-[156px]"
                }`}
                aria-label={`${alt} görsel ${i + 1}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- görseller MinIO'dan doğrudan gelir */}
                <img
                  src={image.url}
                  alt={i === 0 ? alt : ""}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                {isLastWithMore && (
                  <span className="absolute inset-0 flex items-center justify-center bg-slate-900/55 text-base font-semibold text-white">
                    +{sorted.length - 4} fotoğraf
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} galerisi`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setActiveIndex(null)}
        >
          <div className="relative flex max-h-[90vh] max-w-4xl flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex w-full items-center justify-between text-sm text-white/90">
              <span>
                {alt} · {activeIndex + 1} / {sorted.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                className="rounded-md border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                Kapat (Esc)
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- görseller MinIO'dan doğrudan gelir */}
            <img
              src={sorted[activeIndex].url}
              alt={`${alt} ${activeIndex + 1}`}
              className="max-h-[78vh] w-auto rounded-lg object-contain shadow-2xl"
            />
            {sorted.length > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex - 1 + sorted.length) % sorted.length)}
                  className="rounded-md border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white hover:bg-white/20"
                >
                  ← Önceki
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex + 1) % sorted.length)}
                  className="rounded-md border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white hover:bg-white/20"
                >
                  Sonraki →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

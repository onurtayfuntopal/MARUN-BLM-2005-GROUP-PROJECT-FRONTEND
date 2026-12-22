"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

const FEATURED = new Set(["İstanbul", "İzmir", "Muğla", "Bursa"]);

/** Türkçe karakter ve büyük/küçük harf farkını kaldırır (ör. "ist" → "istanbul", "mugla" → "muğla"). */
function normalizeTr(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .trim();
}

export function CityCombobox({
  cities,
  defaultValue,
  name = "sehir",
  required = true,
}: {
  cities: readonly string[];
  defaultValue?: string;
  name?: string;
  required?: boolean;
}) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const popularCities = useMemo(() => {
    const order = ["İstanbul", "İzmir", "Muğla", "Bursa"];
    if (cities.length === 0) return order;
    return order.filter((name) => cities.includes(name));
  }, [cities]);

  const filtered = useMemo(() => {
    const needle = normalizeTr(query);
    const source = cities.length > 0 ? cities : popularCities;
    if (!needle) {
      const rest = source.filter((c) => !FEATURED.has(c));
      return { popular: popularCities, others: rest, flat: [...popularCities, ...rest] };
    }
    const matches = source.filter((c) => normalizeTr(c).includes(needle));
    // Başlayanları önce sırala
    matches.sort((a, b) => {
      const aStarts = normalizeTr(a).startsWith(needle) ? 0 : 1;
      const bStarts = normalizeTr(b).startsWith(needle) ? 0 : 1;
      return aStarts - bStarts || a.localeCompare(b, "tr");
    });
    return { popular: [] as string[], others: matches, flat: matches };
  }, [cities, popularCities, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function selectCity(city: string) {
    setQuery(city);
    setOpen(false);
    setHighlighted(0);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlighted((i) => (filtered.flat.length ? (i + 1) % filtered.flat.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setHighlighted((i) => (filtered.flat.length ? (i - 1 + filtered.flat.length) % filtered.flat.length : 0));
    } else if (e.key === "Enter" && open && filtered.flat[highlighted]) {
      e.preventDefault();
      selectCity(filtered.flat[highlighted]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const activeIdx = highlighted < filtered.flat.length ? highlighted : 0;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 text-muted" aria-hidden="true">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
            />
          </svg>
        </span>
        <input
          name={name}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          required={required}
          value={query}
          placeholder="Şehir ara (ör. İstanbul, Muğla...)"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlighted(0);
          }}
          onKeyDown={onKeyDown}
          className="input w-full pr-8 pl-9"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(true);
              setHighlighted(0);
            }}
            aria-label="Şehir seçimini temizle"
            className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-full text-xs text-muted transition hover:bg-row-alt hover:text-ink"
          >
            ×
          </button>
        )}
      </div>

      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-border-warm bg-surface p-1.5 text-ink shadow-xl ring-1 ring-black/5"
        >
          {filtered.flat.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-muted">&ldquo;{query}&rdquo; ile eşleşen şehir bulunamadı.</p>
          ) : (
            <>
              {filtered.popular.length > 0 && (
                <div className="mb-1.5">
                  <p className="px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-gold uppercase">
                    Popüler şehirler
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {filtered.popular.map((city, i) => (
                      <button
                        key={city}
                        type="button"
                        role="option"
                        aria-selected={query === city}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectCity(city);
                        }}
                        onMouseEnter={() => setHighlighted(i)}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                          activeIdx === i
                            ? "bg-gold-soft font-semibold text-header"
                            : "text-ink hover:bg-row-alt"
                        }`}
                      >
                        <span>{city}</span>
                        <span className="text-[11px] text-gold" aria-hidden="true">
                          ★
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filtered.others.length > 0 && (
                <div>
                  {filtered.popular.length > 0 && (
                    <p className="mt-1 border-t border-border-warm/70 px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                      Tüm iller
                    </p>
                  )}
                  <div className="space-y-0.5">
                    {filtered.others.map((city, idx) => {
                      const flatIdx = filtered.popular.length + idx;
                      return (
                        <button
                          key={city}
                          type="button"
                          role="option"
                          aria-selected={query === city}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectCity(city);
                          }}
                          onMouseEnter={() => setHighlighted(flatIdx)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                            activeIdx === flatIdx
                              ? "bg-gold-soft font-semibold text-header"
                              : "text-ink hover:bg-row-alt"
                          }`}
                        >
                          <span>{city}</span>
                          {query === city && <span className="text-xs text-emerald-brand">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

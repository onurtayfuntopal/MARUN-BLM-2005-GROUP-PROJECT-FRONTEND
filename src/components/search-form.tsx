import { addDays, matchCity, MAX_GUESTS, todayInTurkey } from "@/lib/format";

export type SearchValues = { city?: string; checkIn?: string; checkOut?: string; guests?: string };

export const POPULAR_CITIES = [
  { name: "İstanbul", subtitle: "Beyoğlu · Şehir & İş" },
  { name: "Bursa", subtitle: "Nilüfer · Doğa & Termal" },
  { name: "İzmir", subtitle: "Alsancak · Ege Kıyısı" },
  { name: "Muğla", subtitle: "Bodrum · Tatil & Deniz" },
] as const;

/** Otel arama formu; sonuçlar adres çubuğunda kalır (paylaşılabilir). */
export function SearchForm({
  values,
  cities = [],
  action = "/oteller",
  hideCity,
  className,
}: {
  values: SearchValues;
  /** 81 il; hideCity ile gerekmez. */
  cities?: readonly string[];
  action?: string;
  hideCity?: boolean;
  className?: string;
}) {
  const today = todayInTurkey();
  const checkIn = values.checkIn ?? addDays(today, 7);
  const checkOut = values.checkOut ?? addDays(checkIn, 2);

  return (
    <form
      action={action}
      method="get"
      className={`card grid gap-3 sm:grid-cols-2 ${
        hideCity ? "lg:grid-cols-[1fr_1fr_110px_auto]" : "lg:grid-cols-[2fr_1fr_1fr_110px_auto]"
      } lg:items-end ${className ?? ""}`}
      data-testid="search-form"
    >
      {hideCity ? (
        <input type="hidden" name="sehir" value={values.city ?? ""} />
      ) : (
        <label className="field sm:col-span-2 lg:col-span-1">
          <span className="field-label">Şehir</span>
          <select name="sehir" defaultValue={matchCity(cities, values.city) ?? ""} required className="input">
            <option value="" disabled>
              İl seçin
            </option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span className="field-label">Giriş</span>
        <input name="giris" type="date" defaultValue={checkIn} min={today} required className="input" />
      </label>
      <label className="field">
        <span className="field-label">Çıkış</span>
        <input name="cikis" type="date" defaultValue={checkOut} min={addDays(today, 1)} required className="input" />
      </label>
      <label className="field">
        <span className="field-label">Kişi</span>
        <input name="kisi" type="number" min={1} max={MAX_GUESTS} defaultValue={values.guests ?? "2"} required className="input" />
      </label>
      <button type="submit" className="btn btn-primary h-[38px] w-full sm:col-span-2 lg:col-span-1 lg:w-auto">
        {hideCity ? "Fiyatları göster" : "Ara"}
      </button>
    </form>
  );
}

/** Adresteki Türkçe sorgu adlarını okur. */
export function readSearch(params: Record<string, string | string[] | undefined>): SearchValues {
  const one = (v: string | string[] | undefined) => (typeof v === "string" && v !== "" ? v : undefined);
  return { city: one(params.sehir), checkIn: one(params.giris), checkOut: one(params.cikis), guests: one(params.kisi) };
}

export function searchQuery(v: SearchValues): string {
  const q = new URLSearchParams();
  if (v.city) q.set("sehir", v.city);
  if (v.checkIn) q.set("giris", v.checkIn);
  if (v.checkOut) q.set("cikis", v.checkOut);
  if (v.guests) q.set("kisi", v.guests);
  return q.toString();
}

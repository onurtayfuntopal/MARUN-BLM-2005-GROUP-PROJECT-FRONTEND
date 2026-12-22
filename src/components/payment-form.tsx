"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { initialState, type ActionState } from "@/lib/form";

type Props = {
  action: (state: ActionState, data: FormData) => Promise<ActionState>;
  total: string;
  /** Kartın altında gösterilen sipariş özeti. */
  summary?: ReactNode;
};

const digits = (value: string) => value.replace(/\D/g, "");

function formatNumber(value: string) {
  return digits(value).slice(0, 16).replace(/(.{4})(?=.)/g, "$1 ");
}

function formatExpiry(value: string) {
  const d = digits(value).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

/** Kart numarasının ilk hanesinden tahmin edilen ağ; yalnızca kartın görünümü içindir. */
function brandOf(number: string) {
  const first = digits(number)[0];
  if (first === "4") return "VISA";
  if (first === "5") return "MASTERCARD";
  if (first === "9") return "TROY";
  return "";
}

function CardPreview({
  number,
  holder,
  expiry,
  cvv,
  flipped,
}: {
  number: string;
  holder: string;
  expiry: string;
  cvv: string;
  flipped: boolean;
}) {
  const shown = (number.replace(/\s/g, "").padEnd(16, "•").match(/.{1,4}/g) ?? []).join(" ");
  const face = "absolute inset-0 overflow-hidden rounded-2xl p-5 shadow-2xl ring-1 ring-white/10";
  const shine = "pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-gold/15 blur-3xl";
  const hidden = { backfaceVisibility: "hidden" as const, WebkitBackfaceVisibility: "hidden" as const };
  return (
    <div className="mx-auto w-full max-w-sm" style={{ perspective: "1000px" }} data-testid="card-preview">
      <div
        className="relative aspect-[1.586] w-full transition-transform duration-500"
        style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "none" }}
        data-flipped={flipped}
      >
        <div className={`${face} flex flex-col justify-between bg-gradient-to-br from-header via-[#232B3A] to-[#3B3324] text-white`} style={hidden}>
          <span className={shine} aria-hidden="true" />
          <div className="relative flex items-start justify-between">
            <span className="h-8 w-11 rounded-md bg-gradient-to-br from-gold to-[#9E7B37] ring-1 ring-white/20" aria-hidden="true" />
            <span className="text-sm font-semibold tracking-widest text-gold">{brandOf(number)}</span>
          </div>
          <div className="relative font-mono text-xl tracking-widest sm:text-2xl" data-testid="card-number">
            {shown}
          </div>
          <div className="relative flex items-end justify-between gap-4 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] tracking-wider text-white/60 uppercase">Kart sahibi</div>
              <div className="truncate text-sm uppercase">{holder || "AD SOYAD"}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-wider text-white/60 uppercase">Son kullanma</div>
              <div className="text-sm">{expiry || "AA/YY"}</div>
            </div>
          </div>
        </div>
        <div
          className={`${face} flex flex-col justify-between bg-gradient-to-br from-header via-[#232B3A] to-[#3B3324] text-white`}
          style={{ ...hidden, transform: "rotateY(180deg)" }}
        >
          <div className="-mx-5 mt-2 h-10 bg-black/70" aria-hidden="true" />
          <div className="flex items-center gap-3">
            <div className="h-9 flex-1 rounded bg-white/90" aria-hidden="true" />
            <div className="w-16 rounded bg-white px-2 py-1.5 text-center font-mono text-sm text-header" data-testid="card-cvv">
              {cvv || "•••"}
            </div>
          </div>
          <p className="text-[10px] text-white/60">Bu bir simülasyondur; kart bilgisi sunucuya gönderilmez.</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Ödeme adımı. Kart alanları yalnızca tarayıcıda durur ve sunucuya gönderilmez; tek doğrulama kart numarasının
 * 16 haneli olmasıdır. KVKK onayı işaretlenmeden ödeme alınmaz.
 */
export function PaymentForm({ action, total, summary }: Props) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const [number, setNumber] = useState("");
  const [holder, setHolder] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [flipped, setFlipped] = useState(false);
  const [kvkk, setKvkk] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(() => {
    if (state === initialState) return;
    if (!state.ok && state.error) toast.error(state.error);
  }, [state]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: string[] = [];
    if (digits(number).length !== 16) found.push("Kart numarası 16 haneli olmalıdır.");
    if (!kvkk) found.push("Devam etmek için KVKK aydınlatma metnini onaylayın.");
    setProblems(found);
    if (found.length > 0) {
      toast.error("Girilen bilgileri kontrol edin.");
      return;
    }
    // Kart bilgisi gönderilmez: yalnızca simülasyon sonucu ve onay.
    const data = new FormData();
    data.set("scenario", new FormData(event.currentTarget).get("scenario") ?? "SUCCESS");
    data.set("kvkk", "true");
    startTransition(() => dispatch(data));
  }

  return (
    <form onSubmit={submit} noValidate data-testid="payment-form" className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4 rounded-2xl border border-border-warm bg-surface p-6 shadow-sm">
        <h2 className="font-serif text-xl font-semibold text-header">Kart bilgileri</h2>
        <div className="field">
          <label className="flex flex-col gap-1">
            <span className="field-label">Kart numarası *</span>
            <input
              className="input rounded-xl py-3 font-mono"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0000 0000 0000 0000"
              value={number}
              onChange={(e) => setNumber(formatNumber(e.target.value))}
              onFocus={() => setFlipped(false)}
            />
          </label>
        </div>
        <div className="field">
          <label className="flex flex-col gap-1">
            <span className="field-label">Kart sahibi</span>
            <input
              className="input rounded-xl py-3 uppercase"
              autoComplete="off"
              placeholder="AD SOYAD"
              value={holder}
              maxLength={40}
              onChange={(e) => setHolder(e.target.value)}
              onFocus={() => setFlipped(false)}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="field">
            <label className="flex flex-col gap-1">
              <span className="field-label">Son kullanma</span>
              <input
                className="input rounded-xl py-3 font-mono"
                inputMode="numeric"
                autoComplete="off"
                placeholder="AA/YY"
                value={expiry}
                onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                onFocus={() => setFlipped(false)}
              />
            </label>
          </div>
          <div className="field">
            <label className="flex flex-col gap-1">
              <span className="field-label">CVV</span>
              <input
                className="input rounded-xl py-3 font-mono"
                inputMode="numeric"
                autoComplete="off"
                placeholder="•••"
                value={cvv}
                onChange={(e) => setCvv(digits(e.target.value).slice(0, 4))}
                onFocus={() => setFlipped(true)}
                onBlur={() => setFlipped(false)}
              />
            </label>
          </div>
        </div>

        <label className="field flex flex-col gap-1 pt-2 text-sm">
          <span className="field-label">Simülasyon sonucu</span>
          <select name="scenario" className="input rounded-xl py-3" defaultValue="SUCCESS">
            <option value="SUCCESS">Başarılı ödeme</option>
            <option value="DECLINED">Reddedilen ödeme</option>
          </select>
        </label>

        <div className="flex items-start gap-3 pt-2 text-sm">
          <input
            id="kvkk"
            type="checkbox"
            checked={kvkk}
            onChange={(e) => setKvkk(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-brand"
          />
          <label htmlFor="kvkk" className="text-slate-700">
            <Link href="/kvkk" target="_blank" rel="noopener">
              KVKK aydınlatma metnini
            </Link>{" "}
            okudum ve kabul ediyorum.
          </label>
        </div>

        {problems.length > 0 && (
          <ul role="alert" className="alert alert-error list-disc pl-8">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}

        <button type="submit" className="btn btn-gold w-full rounded-xl py-3.5 text-base" disabled={pending}>
          {pending ? "İşleniyor…" : `${total} öde ve onayla`}
        </button>
      </div>

      <div className="order-first space-y-6 lg:sticky lg:top-6 lg:order-none">
        <CardPreview number={number} holder={holder} expiry={expiry} cvv={cvv} flipped={flipped} />
        {summary}
      </div>
    </form>
  );
}

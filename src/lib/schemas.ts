import { z } from "zod";
import { addDays, MAX_GUESTS, nightsBetween, todayInTurkey } from "@/lib/format";

/**
 * Form şemaları. Aynı şema tarayıcıda (gönderimden önce) ve Next.js sunucusunda (Server Action'da) kullanılır.
 * Asıl doğrulama yine Java'dadır.
 */

const text = (label: string, max: number) =>
  z
    .string({ error: `${label} gerekli` })
    .trim()
    .min(1, { error: `${label} gerekli` })
    .max(max, { error: `${label} en fazla ${max} karakter olabilir` });

const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} en fazla ${max} karakter olabilir` })
    .optional()
    .transform((v) => (v ? v : undefined));

const PHONE_ERROR = "Geçerli bir 10 haneli telefon numarası girin (ör. 0555 555 55 55)";

/** 10 haneli Türkiye telefon numarasını doğrular (baştaki 0 veya +90 isteğe bağlı) ve 0XXX XXX XX XX biçimine çevirir. */
function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^[+\d\s()-]+$/.test(trimmed)) return null;
  let digits = trimmed.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("90")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length !== 10 || digits.startsWith("0")) return null;
  return `0${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`;
}

const phoneRequired = z
  .string({ error: "Telefon gerekli" })
  .trim()
  .min(1, { error: "Telefon gerekli" })
  .transform((v, ctx) => {
    const normalized = normalizePhone(v);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: PHONE_ERROR });
      return z.NEVER;
    }
    return normalized;
  });

const phoneOptional = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return undefined;
    const normalized = normalizePhone(v);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: PHONE_ERROR });
      return z.NEVER;
    }
    return normalized;
  });

const fullName = z
  .string({ error: "Ad soyad gerekli" })
  .trim()
  .min(2, { error: "Ad soyad en az 2 karakter olmalı" })
  .max(150, { error: "Ad soyad en fazla 150 karakter olabilir" })
  .regex(/^\p{L}[\p{L}\s.'-]*$/u, { error: "Ad soyad yalnızca harflerden oluşmalı" });

const optionalTime = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => !v || /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v), {
      error: `${label} geçerli bir saat olmalı (ör. 14:00)`,
    });

const email = z
  .string({ error: "E-posta gerekli" })
  .trim()
  .pipe(z.email({ error: "Geçerli bir e-posta adresi girin" }));

const newPassword = z
  .string({ error: "Şifre gerekli" })
  .min(8, { error: "Şifre en az 8 karakter olmalı" })
  .refine((v) => new TextEncoder().encode(v).length <= 72, { error: "Şifre çok uzun" });

/** 81 ilden seçim; seçilmeyen (boş) liste kutusu formda hiç gönderilmez. */
const city = z.string({ error: "Şehir seçin" }).trim().min(1, { error: "Şehir seçin" }).max(100);

const isoDate = (label: string) =>
  z.string({ error: `${label} gerekli` }).regex(/^\d{4}-\d{2}-\d{2}$/, { error: `${label} geçersiz` });

const count = (label: string, min: number, max: number) =>
  z.coerce
    .number({ error: `${label} sayı olmalı` })
    .int({ error: `${label} tam sayı olmalı` })
    .min(min, { error: `${label} en az ${min} olmalı` })
    .max(max, { error: `${label} en fazla ${max} olabilir` });

const amount = (label: string) =>
  z
    .string({ error: `${label} gerekli` })
    .trim()
    .transform((v) => v.replace(",", "."))
    .pipe(z.string().regex(/^\d+(\.\d{1,2})?$/, { error: `${label} geçerli bir tutar olmalı (ör. 1250.00)` }))
    .refine((v) => Number(v) > 0, { error: `${label} sıfırdan büyük olmalı` });

const multiplier = z
  .string({ error: "Çarpan gerekli" })
  .trim()
  .transform((v) => v.replace(",", "."))
  .pipe(z.string().regex(/^\d+(\.\d{1,4})?$/, { error: "Çarpan ondalık sayı olmalı (ör. 0.90)" }))
  .refine((v) => Number(v) > 0 && Number(v) <= 10, { error: "Çarpan 0 ile 10 arasında olmalı" });

const stayDates = z.object({ checkIn: isoDate("Giriş tarihi"), checkOut: isoDate("Çıkış tarihi") });

const stay = <T extends z.ZodRawShape>(shape: T) =>
  stayDates
    .extend(shape)
    .superRefine((v, ctx) => {
      const { checkIn, checkOut } = v as { checkIn: string; checkOut: string };
      const today = todayInTurkey();
      if (checkIn < today) {
        ctx.addIssue({ code: "custom", message: "Giriş tarihi geçmişte olamaz", path: ["checkIn"] });
      }
      if (checkOut <= checkIn) {
        ctx.addIssue({ code: "custom", message: "Çıkış tarihi girişten sonra olmalı", path: ["checkOut"] });
        return;
      }
      if (nightsBetween(checkIn, checkOut) > 30) {
        ctx.addIssue({ code: "custom", message: "Konaklama en fazla 30 gece olabilir", path: ["checkOut"] });
      }
      if (checkOut > addDays(today, 365)) {
        ctx.addIssue({
          code: "custom",
          message: "En fazla 365 gün sonrası için işlem yapılabilir",
          path: ["checkOut"],
        });
      }
    });

export const schemas = {
  login: z.object({ email, password: z.string().min(1, { error: "Şifre gerekli" }) }),
  register: z
    .object({
      email,
      password: newPassword,
      passwordRepeat: z.string(),
      fullName,
      phone: phoneOptional,
    })
    .refine((v) => v.password === v.passwordRepeat, { error: "Şifreler aynı değil", path: ["passwordRepeat"] }),
  profile: z.object({ fullName, phone: phoneOptional }),
  password: z
    .object({
      currentPassword: z.string().min(1, { error: "Mevcut şifre gerekli" }),
      newPassword,
      newPasswordRepeat: z.string(),
    })
    .refine((v) => v.newPassword !== v.currentPassword, {
      error: "Yeni şifre mevcut şifreyle aynı olamaz",
      path: ["newPassword"],
    })
    .refine((v) => v.newPassword === v.newPasswordRepeat, {
      error: "Yeni şifreler aynı değil",
      path: ["newPasswordRepeat"],
    }),
  search: stay({ city: city, guests: count("Kişi sayısı", 1, MAX_GUESTS) }),
  reserve: stay({
    roomTypeId: z.uuid(),
    guests: count("Kişi sayısı", 1, MAX_GUESTS),
    expectedTotal: z.string().optional(),
    phone: phoneOptional,
    guestId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  }),
  change: stay({ guests: count("Kişi sayısı", 1, MAX_GUESTS) }),
  guest: z.object({ fullName, email, phone: phoneRequired }),
  staff: z.object({
    email,
    fullName,
    phone: phoneOptional,
    role: z.enum(["SUPER_ADMIN", "CHAIN_ADMIN", "HOTEL_MANAGER", "RECEPTIONIST"], { error: "Rol seçin" }),
    scopeId: z.string().optional(),
  }),
  chain: z.object({ name: text("Zincir adı", 150) }),
  hotel: z.object({
    name: text("Otel adı", 150),
    city: city,
    address: text("Adres", 300),
    phone: phoneOptional,
    email: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.email({ error: "Geçerli bir e-posta adresi girin" }).optional()),
    starRating: count("Yıldız", 1, 5),
    checkInTime: optionalTime("Giriş saati"),
    checkOutTime: optionalTime("Çıkış saati"),
  }),
  roomType: z.object({
    name: text("Oda tipi adı", 100),
    description: optionalText("Açıklama", 2000),
    basePrice: amount("Taban fiyat"),
    capacity: count("Kapasite", 1, MAX_GUESTS),
  }),
  room: z.object({
    roomTypeId: z.uuid({ error: "Oda tipi seçin" }),
    roomNumber: text("Oda numarası", 10),
    floor: count("Kat", -5, 200),
  }),
  pricingRule: z
    .object({
      type: z.enum(["SEASON", "OCCUPANCY", "EARLY_BOOKING", "LONG_STAY", "LOYALTY"], { error: "Kural türü seçin" }),
      threshold: z.string().optional(),
      startMonth: z.string().optional(),
      endMonth: z.string().optional(),
      multiplier,
    })
    .superRefine((v, ctx) => {
      if (v.type === "SEASON") {
        const s = Number(v.startMonth);
        const e = Number(v.endMonth);
        if (!v.startMonth || !v.endMonth || !Number.isInteger(s) || !Number.isInteger(e) || s < 1 || s > 12 || e < 1 || e > 12) {
          ctx.addIssue({
            code: "custom",
            message: "Sezon kuralı için başlangıç ve bitiş ayı 1 ile 12 arasında olmalı",
            path: ["startMonth"],
          });
        }
        return;
      }
      if (!v.threshold || !/^\d+$/.test(v.threshold)) {
        ctx.addIssue({
          code: "custom",
          message: "Bu kural türü için eşik (tam sayı) girin",
          path: ["threshold"],
        });
        return;
      }
      const n = Number(v.threshold);
      if (v.type === "OCCUPANCY" && (n < 1 || n > 100)) {
        ctx.addIssue({
          code: "custom",
          message: "Doluluk eşiği 1 ile 100 arasında olmalı",
          path: ["threshold"],
        });
      } else if (n < 1) {
        ctx.addIssue({
          code: "custom",
          message: "Eşik en az 1 olmalı",
          path: ["threshold"],
        });
      }
    }),
  multiplier: z.object({ multiplier }),
  linkAccount: z.object({ email }),
} as const;

export type SchemaName = keyof typeof schemas;
export type SchemaOutput<N extends SchemaName> = z.output<(typeof schemas)[N]>;

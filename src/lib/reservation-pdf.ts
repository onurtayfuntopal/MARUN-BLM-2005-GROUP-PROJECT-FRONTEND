import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import QRCode from "qrcode";
import type { Schemas } from "@/lib/api/client";
import { config } from "@/lib/config";
import { formatMoney, nightsBetween, RULE_LABELS, STATUS_LABELS } from "@/lib/format";

type Reservation = Schemas["ReservationView"];
type HotelDetail = Schemas["HotelDetail"];
type Profile = Schemas["AccountProfile"];

/** QR'ın açtığı adres: kod, giriş yapmış kullanıcıyı rezervasyon sayfasına götürür. */
export const qrTarget = (code: string) => `${config.publicSiteUrl}/rezervasyon/kod/${encodeURIComponent(code)}`;
export const pdfUrl = (id: string) => `${config.publicSiteUrl}/rezervasyon/${id}/pdf`;

export function qrDataUrl(code: string) {
  return QRCode.toDataURL(qrTarget(code), { margin: 1, width: 240 });
}

const fontDir = path.join(process.cwd(), "node_modules", "dejavu-fonts-ttf", "ttf");

const hex = (value: string) => {
  const n = parseInt(value.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const C = {
  bg: hex("#FAF8F4"),
  header: hex("#14181F"),
  panel: hex("#1F2633"),
  gold: hex("#C8A45D"),
  goldDark: hex("#9E7B37"),
  goldSoft: hex("#F3ECDC"),
  emerald: hex("#1D5B52"),
  emeraldSoft: hex("#E7F4F1"),
  danger: hex("#9F2B2B"),
  text: hex("#1E2022"),
  muted: hex("#656B73"),
  border: hex("#E0D7C6"),
  white: hex("#FFFFFF"),
  slate: hex("#CBD5E1"),
};

const W = 595;
const H = 842;
const M = 30;

export type PdfExtras = {
  hotel?: HotelDetail | null;
  profile?: Profile | null;
};

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const weekday = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("tr-TR", { weekday: "long", timeZone: "UTC" });

/** Yazıyı verilen genişliğe göre satırlara böler. */
function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const trial = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(trial, size) <= width) current = trial;
    else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Görseli indirir ve verilen oranda kırpılmış JPEG olarak gömer (sharp ile). sharp yoksa JPEG/PNG olduğu gibi
 * gömülür ve sığdırılır; olmadı ya da indirilemezse görsel atlanır.
 */
async function photo(doc: PDFDocument, url: string | undefined, width: number, height: number): Promise<PDFImage | null> {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!response.ok) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    try {
      const sharp = (await import("sharp")).default;
      const cropped = await sharp(bytes)
        .resize({ width: Math.round(width * 4), height: Math.round(height * 4), fit: "cover" })
        .jpeg({ quality: 82 })
        .toBuffer();
      return await doc.embedJpg(cropped);
    } catch {
      const type = response.headers.get("content-type") ?? "";
      if (type.includes("jpeg")) return await doc.embedJpg(bytes);
      if (type.includes("png")) return await doc.embedPng(bytes);
      return null;
    }
  } catch {
    return null;
  }
}

/** Belgeyi Sözde Hotel'in koyu ve altın temasıyla, tek sayfalık rezervasyon onayı olarak üretir. */
export async function reservationPdf(r: Reservation, extras: PdfExtras = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`Sözde Hotel Rezervasyon Onayı - ${r.code}`);
  doc.setAuthor("Sözde Hotel");
  const sans = await doc.embedFont(await readFile(path.join(fontDir, "DejaVuSans.ttf")), { subset: true });
  const sansBold = await doc.embedFont(await readFile(path.join(fontDir, "DejaVuSans-Bold.ttf")), { subset: true });
  const serif = await doc.embedFont(await readFile(path.join(fontDir, "DejaVuSerif-Bold.ttf")), { subset: true });
  const qr = await doc.embedPng(await QRCode.toBuffer(qrTarget(r.code), { margin: 1, width: 400 }));

  const hotel = extras.hotel?.hotel;
  const typeDetail = extras.hotel?.roomTypes.find((t) => t.roomType.id === r.roomTypeId);
  const roomType = typeDetail?.roomType;
  const cover = (typeDetail?.images.find((i) => i.cover) ?? typeDetail?.images[0] ?? extras.hotel?.images.find((i) => i.cover) ?? extras.hotel?.images[0])?.url;
  const roomH = 152;
  const imgW = 200;
  const imgH = roomH - 20;
  const image = await photo(doc, cover, imgW, imgH);

  const page = doc.addPage([W, H]);
  const top = (y: number) => H - y; // yukarıdan ölçülen koordinat

  const rect = (x: number, y: number, w: number, h: number, fill: ReturnType<typeof hex>, radius = 0, border?: ReturnType<typeof hex>) => {
    if (radius === 0) {
      page.drawRectangle({ x, y: top(y + h), width: w, height: h, color: fill, borderColor: border, borderWidth: border ? 0.8 : 0 });
      return;
    }
    const r2 = radius;
    const d = `M ${x + r2} ${y} H ${x + w - r2} Q ${x + w} ${y} ${x + w} ${y + r2} V ${y + h - r2} Q ${x + w} ${y + h} ${x + w - r2} ${y + h} H ${x + r2} Q ${x} ${y + h} ${x} ${y + h - r2} V ${y + r2} Q ${x} ${y} ${x + r2} ${y} Z`;
    page.drawSvgPath(d, { x: 0, y: H, color: fill, borderColor: border, borderWidth: border ? 0.8 : 0 });
  };
  const text = (value: string, x: number, y: number, size: number, font: PDFFont, color = C.text, align: "left" | "right" = "left") => {
    const width = font.widthOfTextAtSize(value, size);
    page.drawText(value, { x: align === "right" ? x - width : x, y: top(y), size, font, color });
  };
  const rule = (x1: number, x2: number, y: number, color = C.border, thickness = 0.8) =>
    page.drawLine({ start: { x: x1, y: top(y) }, end: { x: x2, y: top(y) }, thickness, color });
  const card = (x: number, y: number, w: number, h: number) => rect(x, y, w, h, C.white, 9, C.border);
  const heading = (title: string, x: number, y: number, w: number) => {
    text(title, x, y + 12, 12, serif, C.header);
    rule(x, x + w, y + 20, C.gold, 1);
  };

  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.bg });

  // Üst bant
  page.drawRectangle({ x: 0, y: top(92), width: W, height: 92, color: C.header });
  page.drawRectangle({ x: 0, y: top(95), width: W, height: 3, color: C.gold });
  text("SÖZDE HOTEL", M, 40, 25, serif, C.gold);
  const stars = "★".repeat(Math.min(5, Math.max(1, hotel?.starRating ?? 5)));
  text(stars, M, 57, 9, sans, C.gold);
  text(`${(hotel?.chainName ?? "Luxury Resort").toUpperCase()}${hotel ? `  •  ${hotel.city.toUpperCase()}` : ""}`, M + 50, 57, 8.5, sansBold, C.gold);
  text(hotel ? [hotel.address, hotel.phone].filter(Boolean).join("  •  ") : "", M, 70, 7.5, sans, C.slate);
  text("REZERVASYON ONAY BELGESİ (VOUCHER)", M, 83, 8, sansBold, C.white);

  rect(W - M - 205, 16, 205, 62, C.panel, 8, C.gold);
  const label = STATUS_LABELS[r.status] ?? r.status;
  const chip = sansBold.widthOfTextAtSize(label.toUpperCase(), 7.5) + 16;
  rect(W - M - 193, 24, chip, 15, r.status === "CANCELLED" || r.status === "NO_SHOW" ? C.danger : C.emerald, 5);
  text(label.toUpperCase(), W - M - 185, 34.5, 7.5, sansBold, C.white);
  text("REZERVASYON KODU", W - M - 193, 52, 6.5, sansBold, hex("#9CA3AF"));
  text(r.code, W - M - 193, 69, 15, serif, C.gold);

  let y = 108;

  // Oda kartı
  card(M, y, W - 2 * M, roomH);
  const imgX = M + 10;
  if (image) {
    // Kırpılmış görsel, oranı korunarak kutuya sığdırılır.
    const scale = Math.min(imgW / image.width, imgH / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    page.drawImage(image, { x: imgX + (imgW - w) / 2, y: top(y + 10 + imgH) + (imgH - h) / 2, width: w, height: h });
  } else {
    rect(imgX, y + 10, imgW, imgH, C.goldSoft, 8);
    text("SÖZDE HOTEL", imgX + imgW / 2 - serif.widthOfTextAtSize("SÖZDE HOTEL", 14) / 2, y + 10 + imgH / 2 + 5, 14, serif, C.goldDark);
  }
  const rx = imgX + imgW + 18;
  const rw = W - M - 12 - rx;
  const tag = (hotel?.city ?? r.hotelName).toUpperCase();
  const tagW = sansBold.widthOfTextAtSize(tag, 7) + 14;
  rect(rx, y + 12, tagW, 14, C.goldSoft, 4, hex("#E5D3A8"));
  text(tag, rx + 7, y + 22, 7, sansBold, C.goldDark);
  text(`Oda ${r.roomNumber ?? "—"} — ${r.roomTypeName}`, rx, y + 46, 15, serif, C.header);
  const capacity = roomType ? `Maks. ${roomType.capacity} misafir` : `${r.guestCount} misafir`;
  text(capacity, rx, y + 62, 8.5, sansBold, C.muted);
  let dy = y + 78;
  for (const line of wrap(roomType?.description || `${r.hotelName} standartlarında konforlu konaklama.`, sans, 8.5, rw).slice(0, 3)) {
    text(line, rx, dy, 8.5, sans, C.text);
    dy += 12;
  }
  const amenities = roomType?.amenities ?? [];
  if (amenities.length > 0) {
    text("Oda Donanımları:", rx, y + roomH - 38, 7.5, sansBold, C.text);
    let cx = rx;
    let cy = y + roomH - 32;
    for (const name of amenities.slice(0, 8)) {
      const w = sans.widthOfTextAtSize(name, 7) + 12;
      if (cx + w > rx + rw) {
        cx = rx;
        cy += 15;
      }
      if (cy > y + roomH - 8) break;
      rect(cx, cy, w, 13, C.emeraldSoft, 4);
      text(name, cx + 6, cy + 9.2, 7, sans, C.emerald);
      cx += w + 5;
    }
  }

  // Giriş / çıkış bandı
  y += roomH + 12;
  const stayH = 62;
  card(M, y, W - 2 * M, stayH);
  const nights = nightsBetween(r.checkIn, r.checkOut);
  text("GİRİŞ (CHECK-IN)", M + 16, y + 20, 7, sansBold, C.muted);
  text(longDate(r.checkIn), M + 16, y + 38, 14, serif, C.header);
  text(`${weekday(r.checkIn)}  •  ${hotel?.checkInTime?.slice(0, 5) ?? "14:00"} ve sonrası`, M + 16, y + 51, 7.5, sans, C.muted);
  page.drawLine({ start: { x: M + 190, y: top(y + 12) }, end: { x: M + 190, y: top(y + stayH - 12) }, thickness: 0.8, color: C.border });
  text("ÇIKIŞ (CHECK-OUT)", M + 206, y + 20, 7, sansBold, C.muted);
  text(longDate(r.checkOut), M + 206, y + 38, 14, serif, C.header);
  text(`${weekday(r.checkOut)}  •  En geç ${hotel?.checkOutTime?.slice(0, 5) ?? "12:00"}`, M + 206, y + 51, 7.5, sans, C.muted);
  const boxW = 150;
  rect(W - M - 10 - boxW, y + 9, boxW, stayH - 18, C.goldSoft, 7, hex("#E5D3A8"));
  text("KONAKLAMA SÜRESİ", W - M - 10 - boxW + 10, y + 23, 6.5, sansBold, C.goldDark);
  text(`${nights} Gece  •  ${r.guestCount} Misafir`, W - M - 10 - boxW + 10, y + 40, 11, serif, C.header);

  // Misafir ve ücret
  y += stayH + 12;
  const colH = 192;
  const leftW = (W - 2 * M - 12) * 0.46;
  const rightW = W - 2 * M - 12 - leftW;
  card(M, y, leftW, colH);
  heading("Konaklayacak Misafir Bilgileri", M + 14, y + 8, leftW - 28);
  const profile = extras.profile;
  const guestRows: [string, string][] = [
    ["Ad Soyad", r.guestName],
    ["E-posta Adresi", profile?.email ?? "—"],
    ["Telefon Numarası", profile?.phone ?? "—"],
    ["Misafir Sayısı", `${r.guestCount} kişi`],
    ["Oda Tipi", r.roomTypeName],
  ];
  let gy = y + 44;
  for (const [k, v] of guestRows) {
    text(k, M + 14, gy, 7, sansBold, C.goldDark);
    text(v, M + 14, gy + 12, 9.5, sansBold, C.text);
    gy += 29;
  }

  const px = M + leftW + 12;
  card(px, y, rightW, colH);
  heading("Ücret ve Ödeme Özeti", px + 14, y + 8, rightW - 28);
  const line = (k: string, v: string, yy: number, color = C.muted, font = sans) => {
    text(k, px + 14, yy, 8.5, font, color);
    text(v, px + rightW - 14, yy, 8.5, font, color === C.muted ? C.text : color, "right");
  };
  let py = y + 44;
  const perNight = nights > 0 ? formatMoney((Number(r.subtotal) / nights).toFixed(2)) : formatMoney(r.subtotal);
  line("Gecelik Ortalama Oda Ücreti", perNight, py);
  py += 16;
  line(`Konaklama (${nights} Gece Ara Toplam)`, formatMoney(r.subtotal), py);
  py += 16;
  for (const a of r.adjustments.slice(0, 3)) {
    line(RULE_LABELS[a.ruleType] ?? a.ruleType, formatMoney(a.amount), py, C.emerald, sansBold);
    py += 16;
  }
  rule(px + 14, px + rightW - 14, py - 6);
  rect(px + 12, y + colH - 82, rightW - 24, 42, C.goldSoft, 7, hex("#E5D3A8"));
  text("TOPLAM TUTAR", px + 22, y + colH - 64, 7.5, sansBold, C.text);
  text("KDV dahil", px + 22, y + colH - 51, 6.5, sans, C.muted);
  text(formatMoney(r.total), px + rightW - 22, y + colH - 54, 15, serif, C.emerald, "right");
  const paid = Number(r.paid) > 0;
  rect(px + 12, y + colH - 32, rightW - 24, 20, paid ? C.emeraldSoft : C.goldSoft, 6);
  text(
    paid ? `Ödeme Durumu:  Ödendi (${formatMoney(r.paid)})` : "Ödeme Durumu:  Ödeme bekleniyor",
    px + 22,
    y + colH - 18.5,
    8,
    sansBold,
    paid ? C.emerald : C.goldDark,
  );

  // Kurallar ve QR
  y += colH + 12;
  const rulesH = 148;
  const qrW = 150;
  const rulesW = W - 2 * M - 12 - qrW;
  card(M, y, rulesW, rulesH);
  heading("Önemli Bilgiler ve Otel Kuralları", M + 14, y + 8, rulesW - 28);
  const rules = [
    `Giriş (check-in) saati ${hotel?.checkInTime?.slice(0, 5) ?? "14:00"} ve sonrası, çıkış (check-out) saati en geç ${hotel?.checkOutTime?.slice(0, 5) ?? "12:00"}'dir.`,
    "1774 sayılı Kimlik Bildirme Kanunu gereği girişte T.C. Kimlik Kartı veya Pasaport ibrazı zorunludur.",
    "Girişe 48 saat veya daha fazla süre varken yapılan iptallerde tam iade yapılır; daha geç iptalde ilk gecenin ücreti kesilir.",
    "Ödenmemiş rezervasyonlar 15 dakika sonra otomatik iptal edilir; gelmeme durumunda ilk gece ücreti kesilir.",
    `Rezervasyon sorgulama veya iptal için '${r.code}' kodunu Rezervasyonlarım sayfasında kullanabilirsiniz.`,
  ];
  let ry = y + 38;
  for (const item of rules) {
    const lines = wrap(item, sans, 8, rulesW - 40);
    text("•", M + 14, ry, 8, sansBold, C.goldDark);
    for (const l of lines) {
      text(l, M + 26, ry, 8, sans, C.text);
      ry += 11;
    }
    ry += 4;
  }

  const qx = M + rulesW + 12;
  card(qx, y, qrW, rulesH);
  page.drawImage(qr, { x: qx + (qrW - 92) / 2, y: top(y + 12 + 92), width: 92, height: 92 });
  const scan = "Rezervasyonu görüntüle";
  text(scan, qx + qrW / 2 - sansBold.widthOfTextAtSize(scan, 8) / 2, y + 118, 8, sansBold, C.header);
  const sub = "QR kodu okutun";
  text(sub, qx + qrW / 2 - sans.widthOfTextAtSize(sub, 7) / 2, y + 131, 7, sans, C.muted);

  // Alt bilgi
  rule(M, W - M, H - 50, C.border);
  const now = new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" });
  text(
    `Sözde Hotel İşletmeciliği A.Ş.${hotel?.email ? `  •  ${hotel.email}` : ""}  •  Belge Tarihi: ${now}`,
    M,
    H - 36,
    7,
    sans,
    C.muted,
  );
  text(`${stars} Luxury Resort & SPA`, W - M, H - 36, 7.5, sansBold, C.goldDark, "right");
  text("Bu belge bir ders projesinin simülasyonudur; gerçek ödeme alınmamıştır.", M, H - 24, 6.5, sans, C.muted);

  return doc.save();
}

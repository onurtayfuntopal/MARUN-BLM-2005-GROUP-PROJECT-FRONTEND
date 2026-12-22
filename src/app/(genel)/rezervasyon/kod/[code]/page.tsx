import { redirect } from "next/navigation";
import { api, load } from "@/lib/api/client";

export const metadata = { title: "Rezervasyon" };

/** QR kodun açtığı adres: rezervasyon koduna göre ilgili rezervasyon sayfasına yönlendirir. */
export default async function ByCode({ params }: PageProps<"/rezervasyon/kod/[code]">) {
  const { code } = await params;
  const reservation = await load(
    (await api()).GET("/api/v1/reservations/by-code/{code}", { params: { path: { code: decodeURIComponent(code) } } }),
  );
  redirect(`/rezervasyon/${reservation.id}`);
}

import { ApiError, api, call, load } from "@/lib/api/client";
import { reservationPdf } from "@/lib/reservation-pdf";

export const dynamic = "force-dynamic";

/** Rezervasyon belgesi (PDF). Yalnızca rezervasyonu görebilen oturum açmış kullanıcı indirebilir. */
export async function GET(_: Request, { params }: RouteContext<"/rezervasyon/[id]/pdf">) {
  const { id } = await params;
  const client = await api();
  const reservation = await load(client.GET("/api/v1/reservations/{id}", { params: { path: { id } } }));
  // Otel ve misafir bilgileri belgeyi zenginleştirir; alınamazsa belge yine de üretilir.
  const optional = async <T,>(request: Promise<{ data?: T; error?: unknown; response: Response }>) => {
    try {
      return await call(request);
    } catch (error) {
      if (error instanceof ApiError) return null;
      throw error;
    }
  };
  const [hotel, profile] = await Promise.all([
    optional(client.GET("/api/v1/hotels/{id}", { params: { path: { id: reservation.hotelId } } })),
    optional(client.GET("/api/v1/me")),
  ]);
  const bytes = await reservationPdf(reservation, { hotel, profile });
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="rezervasyon-${reservation.code}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}

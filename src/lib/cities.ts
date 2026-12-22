import "server-only";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { call, clientFor } from "@/lib/api/client";

/**
 * Otel açılabilecek 81 il (backend'deki liste, Türkçe alfabe sırasıyla). İstek başına bir kez okunur.
 * Liste alınamazsa (ör. backend eski sürümdeyse) sayfa çökmesin diye boş döner; şehir kutusu boş kalır.
 */
export const cities = cache(async (): Promise<string[]> => {
  try {
    const client = await clientFor(undefined);
    return await call(client.GET("/api/v1/cities"));
  } catch (error) {
    // Next.js'in kendi sinyalleri (sayfanın dinamik olması, yönlendirme) hata sayılmaz; yutulmamalı.
    unstable_rethrow(error);
    console.error("Şehir listesi alınamadı:", error);
    return [];
  }
});

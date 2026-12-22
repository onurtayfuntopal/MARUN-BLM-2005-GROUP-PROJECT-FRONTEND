"use client";

import { Toaster as Sonner } from "sonner";

/** Uygulama bildirimleri (Sonner). Başarı ve hata mesajları formların yerine burada görünür. */
export function Toaster() {
  return (
    <Sonner
      position="top-right"
      richColors
      closeButton
      duration={5000}
      toastOptions={{ classNames: { toast: "font-sans" } }}
    />
  );
}

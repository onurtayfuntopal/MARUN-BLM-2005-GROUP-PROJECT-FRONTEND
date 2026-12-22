"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger: geri alınamayan ya da etkisi büyük işlemler. */
  tone?: "danger" | "primary";
};

type Request = { options: ConfirmOptions; resolve: (accepted: boolean) => void };

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

/**
 * Uygulamanın onay penceresi. Tarayıcının confirm kutusu yerine kullanılır: tasarıma uyar, Esc ve dışarı tıklama
 * vazgeçer, odak pencerede kalır (yerleşik <dialog> ile).
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();

  const ask = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setRequest((current) => {
          current?.resolve(false);
          return { options, resolve };
        });
      }),
    [],
  );

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (request && !element.open) element.showModal();
    if (!request && element.open) element.close();
  }, [request]);

  function finish(accepted: boolean) {
    request?.resolve(accepted);
    setRequest(null);
  }

  const options = request?.options;
  const danger = options?.tone !== "primary";

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <dialog
        ref={dialog}
        className="confirm-dialog"
        aria-labelledby={titleId}
        aria-describedby={options?.message ? messageId : undefined}
        data-testid="confirm-dialog"
        onCancel={(event) => {
          event.preventDefault();
          finish(false);
        }}
        onClick={(event) => {
          // Pencerenin dışına (arka plana) tıklamak vazgeçmektir.
          if (event.target === event.currentTarget) finish(false);
        }}
      >
        {options && (
          <div className="p-6">
            <div className="flex gap-4">
              <span
                aria-hidden="true"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-semibold ${
                  danger ? "bg-rose-100 text-rose-700" : "bg-teal-100 text-teal-800"
                }`}
              >
                {danger ? "!" : "?"}
              </span>
              <div className="min-w-0">
                <h2 id={titleId} className="text-base font-semibold text-slate-900">
                  {options.title}
                </h2>
                {options.message && (
                  <p id={messageId} className="mt-1 text-sm text-slate-600">
                    {options.message}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn btn-secondary" onClick={() => finish(false)} autoFocus>
                {options.cancelLabel ?? "Vazgeç"}
              </button>
              <button
                type="button"
                className={danger ? "btn btn-danger" : "btn btn-primary"}
                onClick={() => finish(true)}
                data-testid="confirm-accept"
              >
                {options.confirmLabel ?? "Onayla"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

/** Onay penceresini açar; kullanıcı onaylarsa true döner. */
export function useConfirm() {
  const ask = useContext(ConfirmContext);
  if (!ask) throw new Error("useConfirm, ConfirmProvider içinde kullanılmalı");
  return ask;
}

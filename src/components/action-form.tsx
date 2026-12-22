"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useConfirm, type ConfirmOptions } from "@/components/confirm";
import { formValues, initialState, type ActionState } from "@/lib/form";
import { schemas, type SchemaName } from "@/lib/schemas";

type Props = {
  action: (state: ActionState, data: FormData) => Promise<ActionState>;
  /** Gönderimden önce tarayıcıda çalışan, sunucudakiyle aynı şema. */
  schema?: SchemaName;
  submitLabel: string;
  /** Verilirse gönderimden önce onay penceresi açılır. Metin verilirse başlık olur. */
  confirm?: string | ConfirmOptions;
  /** Başarıdan sonra alanlar temizlensin mi. */
  resetOnSuccess?: boolean;
  variant?: "primary" | "secondary" | "danger";
  /** Alanlar ve düğme tek satırda. */
  inline?: boolean;
  className?: string;
  testId?: string;
  children?: ReactNode;
};

const BUTTON: Record<NonNullable<Props["variant"]>, string> = {
  primary: "btn btn-primary",
  secondary: "btn btn-secondary",
  danger: "btn btn-danger",
};

/**
 * Server Action'a bağlı form. Form, React'ın otomatik sıfırlamasını önlemek için elle gönderilir; böylece
 * hata durumunda girilen değerler kaybolmaz.
 */
export function ActionForm({
  action,
  schema,
  submitLabel,
  confirm,
  resetOnSuccess,
  variant = "primary",
  inline,
  className,
  testId,
  children,
}: Props) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const [clientProblems, setClientProblems] = useState<string[] | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const ask = useConfirm();

  // Her yanıt yeni bir nesnedir; bildirim yanıt başına bir kez gösterilir.
  useEffect(() => {
    if (state === initialState) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      if (resetOnSuccess) form.current?.reset();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, resetOnSuccess]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (schema) {
      const result = schemas[schema].safeParse(formValues(data));
      if (!result.success) {
        setClientProblems(result.error.issues.map((i) => i.message));
        toast.error("Girilen bilgileri kontrol edin.");
        return;
      }
    }
    setClientProblems(null);
    if (confirm) {
      const options = typeof confirm === "string" ? { title: confirm } : confirm;
      const accepted = await ask({
        confirmLabel: submitLabel,
        tone: variant === "danger" ? "danger" : "primary",
        ...options,
      });
      if (!accepted) return;
    }
    startTransition(() => dispatch(data));
  }

  // Alan hataları formun yanında kalır; genel mesaj bildirim olarak görünür.
  const problems = clientProblems ?? (state.ok ? [] : (state.problems ?? []));

  return (
    <form ref={form} onSubmit={submit} className={className} data-testid={testId} noValidate>
      <div className={inline ? "flex flex-wrap items-end gap-2" : "space-y-3"}>
        {children}
        <div>
          <button type="submit" className={BUTTON[variant]} disabled={pending}>
            {pending ? "İşleniyor…" : submitLabel}
          </button>
        </div>
      </div>
      {!pending && problems.length > 0 && (
        <ul role="alert" className="alert alert-error mt-3 list-disc pl-8">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {!pending && state.ok && state.secret && (
        <p role="status" className="alert alert-info mt-3">
          {state.secret}
        </p>
      )}
    </form>
  );
}

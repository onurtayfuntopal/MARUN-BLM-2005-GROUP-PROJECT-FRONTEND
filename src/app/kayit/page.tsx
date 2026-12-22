import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AuthSlider } from "@/components/auth-slider";
import { Field, Hidden } from "@/components/ui";
import { register } from "@/lib/actions/auth";

export const metadata = { title: "Kayıt ol" };

export default async function RegisterPage({ searchParams }: PageProps<"/kayit">) {
  const { next } = await searchParams;
  const target = typeof next === "string" ? next : "";

  return (
    <div className="grid min-h-screen w-full lg:grid-cols-2">
      {/* Sol Yarı: Lüks Otel Fotoğraf Slider'ı */}
      <AuthSlider />

      {/* Sağ Yarı: Kayıt Ekranı */}
      <div className="flex min-h-screen flex-col justify-between bg-bg px-6 py-8 sm:px-12 lg:px-16">
        {/* Üst Çubuk */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-ink no-underline hover:no-underline lg:invisible"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-header text-xs font-bold text-gold">
              SH
            </span>
            <span className="text-base font-semibold">Sözde Hotel</span>
          </Link>
          <Link href="/" className="text-sm font-medium text-muted no-underline transition hover:text-header hover:no-underline">
            ← Ana sayfaya dön
          </Link>
        </div>

        {/* Merkez Form */}
        <div className="mx-auto w-full max-w-md py-6">
          <div className="mb-6 space-y-1.5">
            <span className="inline-block text-xs font-semibold tracking-[0.16em] text-gold uppercase">
              Sözde Hotel
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-ink">Kayıt ol</h1>
            <p className="text-sm text-muted">
              Hızlı rezervasyon, şeffaf fiyat takibi ve sadakat indirimleri için hesabınızı oluşturun.
            </p>
          </div>

          <div className="card p-6 sm:p-7">
            <ActionForm action={register} schema="register" submitLabel="Hesap oluştur" testId="register-form">
              <Hidden name="next" value={target} />
              <Field label="Ad soyad" name="fullName" autoComplete="name" required />
              <Field label="E-posta" name="email" type="email" autoComplete="email" required />
              <Field label="Telefon" name="phone" type="tel" autoComplete="tel" hint="İlk rezervasyonda gerekir." />
              <Field label="Şifre" name="password" type="password" autoComplete="new-password" required hint="En az 8 karakter." />
              <Field label="Şifre (tekrar)" name="passwordRepeat" type="password" autoComplete="new-password" required />
            </ActionForm>
          </div>

          <p className="mt-6 text-center text-sm text-muted">
            Zaten hesabınız var mı?{" "}
            <Link
              href={target ? `/giris?next=${encodeURIComponent(target)}` : "/giris"}
              className="font-semibold text-emerald-brand"
            >
              Giriş yapın
            </Link>
          </p>
        </div>

        {/* Alt Not */}
        <p className="text-center text-xs text-muted">
          Sözde Hotel · Güvenli oturum yönetimi
        </p>
      </div>
    </div>
  );
}

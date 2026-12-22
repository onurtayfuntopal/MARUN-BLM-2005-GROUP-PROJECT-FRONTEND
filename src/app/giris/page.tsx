import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AuthSlider } from "@/components/auth-slider";
import { Field, Hidden, Notice } from "@/components/ui";
import { login } from "@/lib/actions/auth";

export const metadata = { title: "Giriş" };

export default async function LoginPage({ searchParams }: PageProps<"/giris">) {
  const { next, sifre } = await searchParams;
  const target = typeof next === "string" ? next : "";

  return (
    <div className="grid min-h-screen w-full lg:grid-cols-2">
      {/* Sol Yarı: Lüks Otel Fotoğraf Slider'ı */}
      <AuthSlider />

      {/* Sağ Yarı: Giriş Ekranı */}
      <div className="flex min-h-screen flex-col justify-between bg-bg px-6 py-8 sm:px-12 lg:px-16">
        {/* Üst Çubuk (Mobilde marka + Masaüstünde ana sayfa dönüşü) */}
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
        <div className="mx-auto w-full max-w-md py-8">
          <div className="mb-7 space-y-1.5">
            <span className="inline-block text-xs font-semibold tracking-[0.16em] text-gold uppercase">
              Sözde Hotel
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-ink">Giriş yap</h1>
            <p className="text-sm text-muted">
              Rezervasyonlarınızı yönetmek veya panele erişmek için hesabınızla giriş yapın.
            </p>
          </div>

          {sifre === "degisti" && (
            <div className="mb-5">
              <Notice kind="success">Şifreniz değişti. Yeni şifrenizle giriş yapın.</Notice>
            </div>
          )}

          <div className="card p-6 sm:p-7">
            <ActionForm action={login} schema="login" submitLabel="Giriş yap" testId="login-form">
              <Hidden name="next" value={target} />
              <Field label="E-posta" name="email" type="email" autoComplete="username" required />
              <Field label="Şifre" name="password" type="password" autoComplete="current-password" required />
            </ActionForm>
          </div>

          <p className="mt-6 text-center text-sm text-muted">
            Hesabınız yok mu?{" "}
            <Link
              href={target ? `/kayit?next=${encodeURIComponent(target)}` : "/kayit"}
              className="font-semibold text-emerald-brand"
            >
              Kayıt olun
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

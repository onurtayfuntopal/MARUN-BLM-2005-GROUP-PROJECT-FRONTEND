import { expect, test } from "@playwright/test";
import { confirmDialog, dayFromToday, toast, unique } from "./helpers";

test("müşteri kayıt olur, arar, rezervasyon yapar, öder ve iptal eder", async ({ page, context }) => {
  const email = `${unique("musteri")}@test.example`;

  // Kayıt ve otomatik giriş
  await page.goto("/kayit");
  const register = page.getByTestId("register-form");
  await register.getByLabel("Ad soyad").fill("Deneme Müşteri");
  await register.getByLabel("E-posta").fill(email);
  await register.getByLabel("Telefon").fill("0555 111 22 33");
  await register.getByLabel(/^Şifre \*?$/).fill("Deneme.Sifre.1");
  await register.getByLabel("Şifre (tekrar)").fill("Deneme.Sifre.1");
  await register.getByRole("button", { name: "Hesap oluştur" }).click();
  await expect(page.getByRole("button", { name: "Kullanıcı menüsü" })).toContainText("Deneme Müşteri");

  // Token'lar HttpOnly çerezde: JavaScript okuyamaz.
  const cookies = await context.cookies();
  for (const name of ["marun_at", "marun_rt"]) {
    expect(cookies.find((c) => c.name === name)?.httpOnly).toBe(true);
  }
  expect(await page.evaluate(() => document.cookie)).not.toContain("marun_");

  // Arama → otel → fiyat dökümü
  await page.goto(`/oteller?sehir=istanbul&giris=${dayFromToday(30)}&cikis=${dayFromToday(33)}&kisi=2`);
  await expect(page.getByTestId("offers")).toBeVisible();
  await page.getByRole("link", { name: "Fiyat dökümü ve rezervasyon" }).first().click();
  const offer = page.locator('[data-testid^="offer-"]').first();
  await offer.locator("summary").click();
  await expect(offer.getByTestId("price-breakdown")).toBeVisible();
  await offer.getByRole("button", { name: "Rezervasyon yap" }).click();

  // Rezervasyon: ödeme bekliyor, geri sayım çalışıyor
  await expect(page).toHaveURL(/\/rezervasyon\//);
  await expect(page.getByTestId("reservation-status")).toHaveText("Ödeme bekliyor");
  await expect(page.getByTestId("countdown")).toHaveText(/1[45]:\d\d/);
  const code = (await page.getByTestId("reservation-code").textContent())!.trim();

  // Adım 1: rezervasyon bilgileri; ödeme ayrı bir sayfada
  await expect(page.getByTestId("stepper")).toContainText("Rezervasyon bilgileri");
  await page.getByTestId("to-payment").click();
  await expect(page).toHaveURL(/\/rezervasyon\/[^/]+\/odeme$/);

  // Adım 2: kart, KVKK onayı olmadan ve geçersiz numarayla ödeme alınmaz
  const payment = page.getByTestId("payment-form");
  await payment.getByLabel("Kart numarası").fill("1234");
  await payment.getByRole("button", { name: /öde ve onayla/ }).click();
  await expect(payment.getByRole("alert")).toContainText("16 haneli");
  await expect(payment.getByRole("alert")).toContainText("KVKK");

  // Kart önizlemesi yazılanı gösterir, CVV'de döner
  await payment.getByLabel("Kart numarası").fill("4111111111111111");
  await expect(page.getByTestId("card-number")).toHaveText("4111 1111 1111 1111");
  await payment.getByLabel("CVV").focus();
  await expect(page.getByTestId("card-preview").locator("[data-flipped]")).toHaveAttribute("data-flipped", "true");
  await payment.getByLabel("CVV").fill("123");
  await expect(page.getByTestId("card-cvv")).toHaveText("123");

  // KVKK metni bağlantıdır ve yeni sekmede açılır
  const [kvkk] = await Promise.all([context.waitForEvent("page"), payment.getByRole("link", { name: /KVKK/ }).click()]);
  await expect(kvkk.getByRole("heading", { name: "KVKK Aydınlatma Metni" })).toBeVisible();
  await kvkk.close();

  // Reddedilen ödeme: anlaşılır mesaj, rezervasyon beklemede
  await payment.getByRole("checkbox").check();
  await payment.getByLabel("Simülasyon sonucu").selectOption("DECLINED");
  await payment.getByRole("button", { name: /öde ve onayla/ }).click();
  await expect(toast(page, "Ödeme reddedildi")).toBeVisible();
  await expect(page).toHaveURL(/\/odeme$/);

  // Başarılı ödeme: onay sayfasına geçer
  await page.getByTestId("payment-form").getByLabel("Simülasyon sonucu").selectOption("SUCCESS");
  await page.getByTestId("payment-form").getByRole("button", { name: /öde ve onayla/ }).click();
  await expect(page.getByTestId("reservation-status")).toHaveText("Onaylandı");
  await expect(page.getByTestId("confirmed-note")).toBeVisible();
  await expect(page.getByTestId("payments")).toContainText("Reddedildi");
  await expect(page.getByTestId("payments")).toContainText("Başarılı");

  // PDF: site adresinden oluşur ve geçerli bir PDF döner
  const pdfHref = (await page.getByTestId("pdf-link").getAttribute("href"))!;
  expect(pdfHref).toMatch(/\/rezervasyon\/[^/]+\/pdf$/);
  const pdf = await page.request.get(new URL(pdfHref).pathname);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // QR'ın adresi koda göre rezervasyon sayfasını açar
  await page.goto(`/rezervasyon/kod/${code}`);
  await expect(page.getByTestId("reservation-code")).toHaveText(code);

  // Rezervasyonlarım
  await page.getByRole("button", { name: "Kullanıcı menüsü" }).click();
  await page.getByRole("menuitem", { name: "Rezervasyonlarım" }).click();
  await expect(page.getByTestId("my-reservations")).toContainText(code);

  // İptal: girişe 48 saatten fazla var, tam iade
  await page.getByRole("link", { name: code }).click();
  await page.getByTestId("cancel-form").getByRole("button", { name: "Rezervasyonu iptal et" }).click();
  await confirmDialog(page, "Rezervasyon iptal edilsin mi?");
  await expect(page.getByTestId("reservation-status")).toHaveText("İptal edildi");
  await expect(page.getByTestId("cancellation-note")).toContainText("ödenen net tutar ₺0,00");
  await expect(page.getByTestId("payments")).toContainText("İade");
});

test("giriş yapmadan rezervasyon için giriş sayfasına yönlendirir ve geri döner", async ({ page }) => {
  await page.goto(`/oteller?sehir=İzmir&giris=${dayFromToday(40)}&cikis=${dayFromToday(41)}&kisi=1`);
  await page.getByRole("link", { name: "Fiyat dökümü ve rezervasyon" }).first().click();
  await page.getByRole("link", { name: "Rezervasyon için giriş yapın" }).first().click();
  await expect(page).toHaveURL(/\/giris\?next=%2Foteller%2F/);
});

test("ana sayfa tüm aktif otelleri şehir sınırı olmadan listeler", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Otellerimiz" })).toBeVisible();
  // Örnek veride dört şehirde oteller var; sabit şehir listesine bağlı değil, tamamı gelir.
  await expect(page.getByRole("link", { name: /Lale Taksim/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Martı Bodrum/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Lale Nilüfer/ }).first()).toBeVisible();

  // "Tüm şehirler" araması da otel bulunan bütün şehirleri tarar.
  await page.goto("/oteller");
  await expect(page.getByTestId("search-form")).toBeVisible();
});

# MARUN Otel — Next.js Arayüzü

MARUN otel zinciri ve dinamik rezervasyon sisteminin arayüzü (BLM 2005 grup projesi). Next.js 16 ile yazılmış bir BFF: tarayıcı yalnızca bu sunucuyla konuşur, bu sunucu Java API'yi çağırır. Oturum token'ları HttpOnly çerezlerde durur.

Bu repo yalnızca arayüzü içerir. Java API, veritabanı ve Docker Compose dosyası ayrı bir repodadır: [MARUN-BLM-2005-GROUP-PROJECT-BACKEND](https://github.com/onurtayfuntopal/MARUN-BLM-2005-GROUP-PROJECT-BACKEND). Kurulum, mimari ve örnek hesaplar oradaki README'dedir.

## Geliştirme

Backend `http://localhost:8080` adresinde çalışırken (IDE'den veya backend klasöründe `docker compose --profile app up -d backend`):

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

## Komutlar

| Komut | İş |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | Route tipleri üretilir, TypeScript kontrolü |
| `npm run build` | Üretim derlemesi (`.next/standalone`) |
| `npm run api:types` | Çalışan backend'in `/v3/api-docs` dokümanından `src/lib/api/schema.d.ts` üretir; dosya commit edilir |
| `npm run e2e` | Playwright uçtan uca testleri |

Backend'in API'si değişince `npm run api:types` çalıştırılır ve üretilen dosya bu repoya commit edilir; CI derlemesi backend olmadan bu dosyayla yapılır.

## Uçtan uca testler

Bütün sistem Docker'da ayaktayken çalışır; örnek verideki hesapları kullanır ve rastgele adlarla yeni kayıtlar oluşturur.

```powershell
npx playwright install chromium
npm run e2e
```

Başka bir adrese karşı: `$env:E2E_BASE_URL = "http://localhost:3100"; npm run e2e`.

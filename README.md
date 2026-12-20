# MARUN Otel — Next.js Arayüzü

MARUN otel zinciri ve dinamik rezervasyon sisteminin arayüzü (BLM 2005 grup projesi). Next.js 16 ile yazılmış bir BFF: tarayıcı yalnızca bu sunucuyla konuşur, bu sunucu Java API'yi çağırır. Oturum token'ları HttpOnly çerezlerde durur.

Java API, veritabanı ve Docker Compose dosyası backend reposundadır: [MARUN-BLM-2005-GROUP-PROJECT-BACKEND](https://github.com/onurtayfuntopal/MARUN-BLM-2005-GROUP-PROJECT-BACKEND). Tasarım ve kararlar: [Faz 7 dokümanı](https://github.com/onurtayfuntopal/MARUN-BLM-2005-GROUP-PROJECT-BACKEND/blob/main/docs/phases/07-ui.md). Sunum akışı ve örnek hesaplar: [DEMO.md](https://github.com/onurtayfuntopal/MARUN-BLM-2005-GROUP-PROJECT-BACKEND/blob/main/docs/DEMO.md).

## Klasör düzeni

İki repo aynı klasörün altında yan yana klonlanır; backend'in Docker Compose dosyası arayüzü `../MARUN-BLM-2005-GROUP-PROJECT-FRONTEND` klasöründen derler:

```text
MARUN-BLM-2005-group-project/
├── MARUN-BLM-2005-GROUP-PROJECT-BACKEND/
└── MARUN-BLM-2005-GROUP-PROJECT-FRONTEND/
```

Farklı bir yer için backend'in `.env` dosyasında `FRONTEND_PATH` verilir.

## Her şeyi Docker'da çalıştırma

Backend klasöründe:

```powershell
docker compose --profile app up -d --build
```

Arayüz: <http://localhost:3000>.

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

# LalVexa VetPet

Teknologji për një kujdes më të mirë.

Platformë SaaS për menaxhimin e klinikave veterinare. Përfshin hyrjen, rolet, izolimin e klinikave, panelin dhe të dhënat demonstruese.

Autorizimi kontrollohet në server. Super administratori menaxhon klinikat dhe abonimet pa hapur kartelat klinike. Çdo klinikë sheh vetëm të dhënat e veta, dhe pronari sheh vetëm kafshët e veta.

I gjithë ndërfaqja është në shqip. Monedha është ALL, zona kohore `Europe/Tirane`, datat `DD.MM.YYYY` dhe ora në format 24-orësh. Skedarët `src/lib/i18n` janë gati për anglishten.

## Çfarë funksionon

- Hyrje me sesion të sigurt dhe role stafi
- Izolim i të dhënave sipas klinikës
- Panel sipas rolit me tregues nga databaza dhe grafikë krahasues
- Qendër njoftimesh me prioritet, filtra dhe lidhje te rekordi
- Detyra individuale dhe ekipi, Kanban, afate, komente dhe historik
- Asistent që jep vetëm sugjerime dhe nuk dërgon të dhëna pa konfigurim e autorizim
- Raporte CSV, Excel dhe PDF me filtra dhe krahasim periudhash
- Pacientë, klientë, takime dhe fatura nga PostgreSQL
- Vizitë mjekësore me dokumentim SOAP, draft me ruajtje automatike, finalizim dhe shtesa të dokumentuara
- Qendra e vaksinimit, skema të miratuara nga veterineri, receta me PDF dhe kujdes parandalues
- Kirurgji, tabelë hospitalizimi, laborator me barkod e PDF, radiografi dhe ekografi
- Farmaci dhe magazinë me lote, FEFO, furnizime, inventarizim dhe Pet Shop opsional
- Financa me katalog, preventivë, fatura të brendshme, pagesa, arkë dhe raporte. Dokumentet nuk paraqiten si fatura të fiskalizuara
- Kalendar ditor, javor, mujor, listë dhe sipas veterinerit, kabinetit e degës
- Sallë pritjeje për recepsionin dhe monitor publik pa të dhëna të pronarit
- Pronarë me kontakt alternativ, preferenca komunikimi, pëlqime dhe dokumente
- Portal i pronarëve, mobile-first dhe PWA, me kartelë, rezervim, receta, fatura, dokumente dhe mesazhe
- Faqe publike rezervimi për çdo klinikë, ftesë e sigurt dhe njoftime email/push. SMS dhe WhatsApp dërgohen vetëm kur ofruesi zyrtar është i konfiguruar
- Kartelë elektronike për çdo kafshë, timeline mjekësore, QR publik i kufizuar, import/eksport Excel
- Kërkim global, Command Palette (`Ctrl+K`), temë e çelët dhe e errët

## Kërkesat

- Node.js 22
- PostgreSQL 16
- Redis (opsional, për kufizimin e tentativave të hyrjes)

## Nisja lokale

```bash
cp .env.example .env
# plotëso DATABASE_URL dhe DEMO_PASSWORD
npm install
npx prisma migrate dev --name init
npm run db:seed
npm run dev -- -H 127.0.0.1 -p 43147
```

Llogaritë e demonstrimit:

- `admin@lalvexa.al` — Super Administrator
- `elira.hoxha@luna.vet` — Administrator Klinike
- `arben.kola@luna.vet` — Mjek Veterinar
- `tea.dervishi@luna.vet` — Recepsionist
- `finance.luna@luna.vet` — Financë
- `farmaci.luna@luna.vet` — Farmacist
- `ana.leka@luna.vet` — Pronar Kafshe
- `bledar.shala@drin.vet` — Mjek në Klinikën Drin

Testi i izolimit: `node scripts/isolation-test.mjs`

Testet: `npm run test:unit`, `npm run test:access` dhe `npm run test:e2e`.

Instalimi, Docker, backup dhe restore janë te `docs/INSTALL.md`.

Fjalëkalimi është vlera e `DEMO_PASSWORD` në `.env`. Mos e vendos këtë vlerë në Git.

## Docker

`docker-compose.yml` ngre PostgreSQL, Redis, aplikacionin dhe Nginx. Databaza dhe Redis nuk publikohen në host. Volumet ruhen për të dhënat, skedarët privatë dhe Redis.

```bash
docker compose up -d --build
```

Para nisjes, vendos në `.env` vlerat `POSTGRES_PASSWORD`, `SESSION_SECRET`, `DEMO_PASSWORD` dhe portat `HTTP_PORT` / `HTTPS_PORT`.

## Deployment

`deploy/deploy.sh` kontrollon portat, bën backup, ndërton imazhin dhe ngre vetëm stack-un e VetLuna.

- Backup: `deploy/backup.sh`
- Restore prove: `deploy/restore.sh backups/<stamp>`
- Restore prodhimi: `deploy/restore.sh backups/<stamp> --production`
- Rollback: `deploy/rollback.sh backups/<stamp>`
- Monitorimi: `deploy/uptime-check.sh`

Nginx shërben HTTPS kur `deploy/certs/fullchain.pem` dhe `deploy/certs/privkey.pem` janë të pranishme. Për një URL të përkohshme mund të përdoret `nip.io` pasi të dihet IP e serverit.

## Siguria

- Fjalëkalimet ruhen me bcrypt
- Sesioni është cookie `httpOnly`
- Çdo pyetje filtrohet me `clinicId`
- Kërkesat që ndryshojnë gjendje refuzojnë `Sec-Fetch-Site` të huaj
- Sekretet lexohen nga mjedisi dhe nuk duhen commit-uar

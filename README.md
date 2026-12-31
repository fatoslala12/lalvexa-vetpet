# VetLuna – Powered by LalVexa

Platformë SaaS për menaxhimin e klinikave veterinare. Faza e parë përfshin hyrjen, databazën, panelin dhe të dhënat demonstruese.

I gjithë ndërfaqja është në shqip. Monedha është ALL, zona kohore `Europe/Tirane`, datat `DD.MM.YYYY` dhe ora në format 24-orësh. Skedarët `src/lib/i18n` janë gati për anglishten.

## Çfarë funksionon

- Hyrje me sesion të sigurt dhe role stafi
- Izolim i të dhënave sipas klinikës
- Panel me tregues, grafikë dhe axhendën e ditës
- Pacientë, klientë, takime dhe fatura nga PostgreSQL
- Kërkim global, Command Palette (`Ctrl+K`), njoftime, temë e çelët dhe e errët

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

- `elira.hoxha@luna.vet`
- `arben.kola@luna.vet`
- `tea.dervishi@luna.vet`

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
- Rollback: `deploy/rollback.sh backups/<stamp>`

Nginx shërben HTTPS kur `deploy/certs/fullchain.pem` dhe `deploy/certs/privkey.pem` janë të pranishme. Për një URL të përkohshme mund të përdoret `nip.io` pasi të dihet IP e serverit.

## Siguria

- Fjalëkalimet ruhen me bcrypt
- Sesioni është cookie `httpOnly`
- Çdo pyetje filtrohet me `clinicId`
- Kërkesat që ndryshojnë gjendje refuzojnë `Sec-Fetch-Site` të huaj
- Sekretet lexohen nga mjedisi dhe nuk duhen commit-uar

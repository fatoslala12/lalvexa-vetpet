# Instalimi i LalVexa VetPet 1.0.0

Ky dokument përshkruan instalimin e LalVexa VetPet. Ambienti lokal është për zhvillim dhe demonstrim. Prodhimi është stack-u Docker i ndarë, me PostgreSQL dhe Redis të brendshëm.

## Kërkesat

- Node.js 22 për nisjen lokale
- PostgreSQL 16
- Redis
- Docker dhe Docker Compose për prodhimin

## Nisja lokale

1. Kopjo `.env.example` në `.env`.
2. Plotëso `DATABASE_URL`, `SESSION_SECRET` dhe `DEMO_PASSWORD`.
3. `npm install`
4. `npx prisma migrate deploy`
5. `npm run db:seed` vetëm në një databazë bosh demonstrimi.
6. `npm run dev -- -H 127.0.0.1 -p 43147`

Seed-i fshin dhe rikrijon të dhënat demonstruese. Mos e nis në prodhim.

## Prodhimi me Docker

1. Vendos në `.env` vlerat `POSTGRES_PASSWORD`, `SESSION_SECRET`, `DEMO_PASSWORD`, `HTTP_PORT` dhe `HTTPS_PORT`.
2. Vendos certifikatat te `deploy/certs/fullchain.pem` dhe `deploy/certs/privkey.pem`.
3. `docker compose build app`
4. `docker compose up -d postgres redis`
5. `docker compose run --rm --no-deps app npx prisma migrate deploy`
6. `docker compose up -d`

Mos përdor `deploy/deploy.sh` në një server që ka tashmë të dhëna, sepse ai skript nis seed-in.

PostgreSQL dhe Redis nuk publikohen në host. Aplikacioni dëgjon vetëm brenda rrjetit Docker. Nginx publikon HTTP dhe HTTPS.

## Kontejnerët

| Shërbimi | Roli |
| --- | --- |
| `postgres` | Databaza PostgreSQL 16, volum `vetluna_pg` |
| `redis` | Kufizimi i tentativave të hyrjes, volum `vetluna_redis` |
| `app` | Next.js, dokumentet private te volum `vetluna_storage` |
| `nginx` | HTTPS, ridrejtimi HTTP dhe header-at e sigurisë |

## Backup dhe restore

- Backup: `deploy/backup.sh`
- Restore prove: `deploy/restore.sh backups/<stamp>`
- Restore prodhimi: `deploy/restore.sh backups/<stamp> --production`

Restore i provës krijon databazën `vetluna_restore` dhe nuk prek `vetluna`.

## Monitorimi

`GET /api/health` kthen `{ "ok": true }` kur databaza përgjigjet. `deploy/uptime-check.sh` e kontrollon këtë URL çdo 5 minuta dhe shkruan rezultatin në log. Certifikata aktuale e IP-së është e vetëfirmosur, prandaj kontrolli përdor `curl -k`.

## Ndarja e ambientit

Zhvillimi lokal përdor databazën lokale. Prodhimi përdor volumet Docker `vetluna_*`. Të dy ambientet nuk ndajnë databazë, storage ose sekrete.

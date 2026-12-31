#!/usr/bin/env bash
set -euo pipefail

# Instalon ose përditëson VetLuna pa prekur shërbimet e tjera të hostit.
# Kërkon .env në rrënjë. Nuk ekspozon PostgreSQL ose Redis jashtë rrjetit Docker.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  echo "Mungon .env. Kopjo .env.example dhe plotëso sekretet."
  exit 1
fi

echo "Portat në përdorim:"
ss -tlnp || true

echo "Kontejnerët ekzistues:"
docker ps --format 'table {{.Names}}\t{{.Ports}}\t{{.Status}}' || true

mkdir -p deploy/certs backups

if [[ ! -f deploy/certs/fullchain.pem || ! -f deploy/certs/privkey.pem ]]; then
  echo "Certifikatat mungojnë. Për nisjen e parë përdoret konfigurimi HTTP i përkohshëm."
  cp deploy/nginx.http.conf deploy/nginx.conf
fi

./deploy/backup.sh || echo "Backup-i i parë u anashkalua sepse stack-u ende nuk është ngritur."

docker compose build app
docker compose up -d postgres redis
docker compose run --rm --no-deps app npx prisma migrate deploy
docker compose run --rm --no-deps -e DEMO_PASSWORD app npx tsx prisma/seed.ts
docker compose up -d

echo "VetLuna u ngrit. Kontrollo portën HTTP_PORT / HTTPS_PORT në .env."

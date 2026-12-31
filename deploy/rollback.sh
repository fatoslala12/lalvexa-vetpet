#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="${1:-}"

if [[ -z "$TARGET" ]]; then
  echo "Përdorimi: deploy/rollback.sh <dosja-e-backup>"
  exit 1
fi

if [[ ! -f "$TARGET/vetluna.sql" ]]; then
  echo "Backup-i nuk u gjet: $TARGET"
  exit 1
fi

docker compose -f "$ROOT/docker-compose.yml" exec -T postgres \
  psql -U vetluna -d vetluna -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

docker compose -f "$ROOT/docker-compose.yml" exec -T postgres \
  psql -U vetluna -d vetluna < "$TARGET/vetluna.sql"

if [[ -f "$TARGET/storage.tar.gz" ]]; then
  docker run --rm -v vetluna_storage:/data -v "$TARGET":/backup alpine \
    sh -c "rm -rf /data/* && tar xzf /backup/storage.tar.gz -C /data"
fi

docker compose -f "$ROOT/docker-compose.yml" up -d --no-deps app nginx
echo "Rollback u krye nga $TARGET"

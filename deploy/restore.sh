#!/usr/bin/env bash
set -euo pipefail

# Rikthen një backup VetLuna. Pa argument rikthen në databazën e testit, jo në prodhim.
# Përdorim:
#   deploy/restore.sh backups/<stamp>
#   deploy/restore.sh backups/<stamp> --production

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAMP_DIR="${1:-}"
MODE="${2:-}"

if [[ -z "$STAMP_DIR" || ! -f "$STAMP_DIR/vetluna.sql" ]]; then
  echo "Jep dosjen e backup-it që përmban vetluna.sql."
  exit 1
fi

if [[ "$MODE" == "--production" ]]; then
  TARGET_DB="vetluna"
  echo "Rikthim në databazën e prodhimit vetluna."
else
  TARGET_DB="vetluna_restore"
  echo "Rikthim në databazën e testit vetluna_restore."
fi

docker compose -f "$ROOT/docker-compose.yml" exec -T postgres \
  psql -U vetluna -d postgres -v ON_ERROR_STOP=1 \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TARGET_DB}' AND pid <> pg_backend_pid();" \
  -c "DROP DATABASE IF EXISTS ${TARGET_DB};" \
  -c "CREATE DATABASE ${TARGET_DB} OWNER vetluna;"

docker compose -f "$ROOT/docker-compose.yml" exec -T postgres \
  psql -U vetluna -d "$TARGET_DB" -v ON_ERROR_STOP=1 < "$STAMP_DIR/vetluna.sql"

if [[ -f "$STAMP_DIR/storage.tar.gz" && "$MODE" == "--production" ]]; then
  docker run --rm -v vetluna_storage:/data -v "$ROOT/$STAMP_DIR":/backup alpine \
    sh -c "rm -rf /data/* && tar xzf /backup/storage.tar.gz -C /data"
fi

TABLES="$(docker compose -f "$ROOT/docker-compose.yml" exec -T postgres \
  psql -U vetluna -d "$TARGET_DB" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';")"
echo "Rikthimi u krye. Tabela publike: ${TABLES}"

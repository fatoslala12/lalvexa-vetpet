#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
DEST="${ROOT}/backups/${STAMP}"
mkdir -p "$DEST"

docker compose -f "$ROOT/docker-compose.yml" exec -T postgres \
  pg_dump -U vetluna -d vetluna > "$DEST/vetluna.sql"

docker run --rm -v vetluna_storage:/data -v "$DEST":/backup alpine \
  tar czf /backup/storage.tar.gz -C /data .

echo "$STAMP" > "$ROOT/backups/LATEST"
echo "Backup u ruajt te $DEST"

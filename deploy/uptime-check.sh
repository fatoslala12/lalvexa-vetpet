#!/usr/bin/env bash
set -euo pipefail

# Kontrollon vetëm shëndetin e LalVexa VetPet. Nuk prek shërbimet e tjera.
URL="${UPTIME_URL:-https://127.0.0.1:8443/api/health}"
LOG="${UPTIME_LOG:-/opt/lalvexa-vetpet/logs/uptime.log}"
mkdir -p "$(dirname "$LOG")"
STAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
if curl -kfsS --max-time 15 "$URL" | grep -q '"ok":true'; then
  echo "$STAMP OK $URL" >> "$LOG"
else
  echo "$STAMP FAIL $URL" >> "$LOG"
  exit 1
fi

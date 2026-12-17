#!/usr/bin/env bash
# health-check.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
fail=0
for u in "http://127.0.0.1:8950/health" "http://127.0.0.1:8911/api/auth/me" "http://127.0.0.1:80/"; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$u" || echo 000)
  echo "$u → $code"; [ "$code" = "200" ] || [ "$code" = "401" ] || fail=1
done
[ "$fail" = "0" ] && echo "HEALTH OK" || { echo "HEALTH FAILED"; exit 1; }

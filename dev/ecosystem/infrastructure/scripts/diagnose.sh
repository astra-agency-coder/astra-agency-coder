#!/usr/bin/env bash
# diagnose.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
echo "== docker =="; docker compose ps
echo "== disk =="; df -h / /var/backups 2>/dev/null | tail -2
echo "== memory =="; free -m | head -2
echo "== logs (tail) =="; docker compose logs --tail 5 central-api

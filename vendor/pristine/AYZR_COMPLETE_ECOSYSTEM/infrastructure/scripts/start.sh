#!/usr/bin/env bash
# start.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
docker compose up -d
echo "AYZR started — health: bash infrastructure/scripts/health-check.sh"

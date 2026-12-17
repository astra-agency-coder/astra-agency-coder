#!/usr/bin/env bash
# update.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
bash infrastructure/scripts/backup.sh && docker compose pull && bash infrastructure/scripts/deploy.sh && bash infrastructure/scripts/health-check.sh

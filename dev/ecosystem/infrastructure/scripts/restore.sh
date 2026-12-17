#!/usr/bin/env bash
# restore.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
LATEST=$(ls -t /var/backups/ayzr/manifest-*.json 2>/dev/null | head -1)
[ -n "$LATEST" ] && node database/backup-restore/restore.js --manifest "$LATEST" || { echo "no backup found"; exit 1; }

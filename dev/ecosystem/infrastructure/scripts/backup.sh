#!/usr/bin/env bash
# backup.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
mkdir -p /var/backups/ayzr
node database/backup-restore/backup.js --out /var/backups/ayzr
echo "backup OK — خزّن نسخة خارج الخادم (S3/rclone) وفق BACKUP_AND_RESTORE_AR.md"

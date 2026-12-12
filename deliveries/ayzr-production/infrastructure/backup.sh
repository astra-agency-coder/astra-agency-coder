#!/usr/bin/env bash
# ==========================================================================
# AYZR daily database backup — pg_dump → infrastructure/backups/, 14-day
# retention. Installed as a cron job by deploy.sh.
# ==========================================================================
set -euo pipefail

cd "$(dirname "$0")"

STAMP="$(date +%Y%m%d_%H%M%S)"
OUT="backups/ayzr_prod_${STAMP}.sql.gz"
KEEP_DAYS=14

mkdir -p backups

# Read credentials from .env (compose-internal host: postgres).
DB_USER="ayzr_admin"
DB_NAME="ayzr_prod"
if [ -f .env ]; then
  # shellcheck disable=SC1091
  . ./.env
fi

docker exec ayzr_postgres \
  pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --clean \
  | gzip > "$OUT"

# Retention: delete backups older than KEEP_DAYS days.
find backups -name 'ayzr_prod_*.sql.gz' -type f -mtime +"$KEEP_DAYS" -delete

echo "[$(date '+%F %T')] backup written: $OUT ($(du -h "$OUT" | cut -f1))"

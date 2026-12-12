#!/usr/bin/env bash
# ==========================================================================
# AYZR — one-command production deploy (24/7 VPS)
#   bash infrastructure/deploy.sh
# Prereqs: Docker Engine + Compose v2, DNS pointing both domains at this VPS,
#          infrastructure/.env filled (cp .env.example .env).
# ==========================================================================
set -euo pipefail

cd "$(dirname "$0")"          # infrastructure/
ROOT="$(cd .. && pwd)"

bold()  { printf '\033[1m%s\033[0m\n' "$*"; }
fail()  { printf '\033[31m✖ %s\033[0m\n' "$*" >&2; exit 1; }
ok()    { printf '\033[32m✔ %s\033[0m\n' "$*"; }

bold "── AYZR deploy starting ────────────────────────────────"

# 1) Sanity checks -----------------------------------------------------------
command -v docker >/dev/null 2>&1 || fail "Docker Engine is not installed (see DEPLOYMENT_GUIDE.md §2)."
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 plugin missing."

[ -f .env ] || fail "infrastructure/.env missing — run: cp .env.example .env && nano .env"

# Source to validate required variables exist.
set -a; # shellcheck disable=SC1091
. ./.env; set +a
: "${DB_PASSWORD:?DB_PASSWORD missing in .env}"
: "${REDIS_PASSWORD:?REDIS_PASSWORD missing in .env}"
: "${JWT_SECRET:?JWT_SECRET missing in .env}"
: "${WATERMARK_SALT:?WATERMARK_SALT missing in .env}"

for f in nginx/certs/fullchain.pem nginx/certs/privkey.pem; do
  [ -f "$f" ] || fail "SSL cert missing: infrastructure/$f (see DEPLOYMENT_GUIDE.md §5)"
done

# 2) Build & start the stack -------------------------------------------------
bold "Building images (backend + admin dashboard)…"
docker compose build --pull

bold "Starting PostgreSQL & Redis…"
docker compose up -d postgres redis
docker compose wait postgres >/dev/null 2>&1 || true
docker compose wait redis    >/dev/null 2>&1 || true

bold "Applying database migrations…"
docker compose run --rm --no-deps api \
  npx prisma migrate deploy

bold "Seeding staff accounts + demo content (safe if already seeded)…"
docker compose run --rm --no-deps api node dist/prisma/seed.js

bold "Starting full stack (api, admin_web, nginx)…"
docker compose up -d

# 3) Health checks -----------------------------------------------------------
bold "Waiting for the API health check…"
for i in $(seq 1 30); do
  if docker exec ayzr_api node -e \
      "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" \
      >/dev/null 2>&1; then
    ok "API is healthy."
    break
  fi
  [ "$i" = 30 ] && { docker logs --tail 40 ayzr_api; fail "API failed to become healthy."; }
  sleep 2
done

docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'

# 4) Daily backup cron (idempotent) ------------------------------------------
bold "Installing the daily 03:00 database backup cron…"
chmod +x "$ROOT/infrastructure/backup.sh"
CRON_LINE="0 3 * * * /bin/bash $ROOT/infrastructure/backup.sh >> $ROOT/infrastructure/backups/backup.log 2>&1"
mkdir -p "$ROOT/infrastructure/backups"
( crontab -l 2>/dev/null | grep -v "ayzr_backup_marker" | grep -vF "$ROOT/infrastructure/backup.sh" ; \
  echo "$CRON_LINE  # ayzr_backup_marker" ) | crontab -
ok "Backup cron installed (keeps the last 14 days)."

bold "─────────────────────────────────────────────────────────"
ok "AYZR is live:"
ok "   • Admin dashboard : https://${ADMIN_DOMAIN:-admin.yourdomain.com}"
ok "   • API health      : https://${API_DOMAIN:-api.yourdomain.com}/api/health"
ok "   • Socket.IO       : wss://${API_DOMAIN:-api.yourdomain.com}/socket.io"
bold "Next: log into the dashboard with SEED_ADMIN_EMAIL and publish your first signal."

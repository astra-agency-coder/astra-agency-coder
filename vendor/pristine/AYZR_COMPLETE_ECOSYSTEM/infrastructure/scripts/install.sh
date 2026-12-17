#!/usr/bin/env bash
# AYZR VPS install — Ubuntu 24.04 (تشغيل واحد عند أول تسليم)
set -euo pipefail
cd "$(dirname "$0")/../../.."
echo "[1/5] فحص Docker…"
command -v docker >/dev/null || { curl -fsSL https://get.docker.com | sh; }
docker compose version >/dev/null 2>&1 || apt-get install -y docker-compose-plugin
echo "[2/5] توليد الأسرار إن لم توجد (.env)…"
[ -f .env ] || { cp env.example .env; bash infrastructure/scripts/generate-secrets.sh; echo "→ عدّل .env ثم أعد تشغيل install.sh"; exit 0; }
echo "[3/5] تهيئة PostgreSQL (migrations)…"
docker compose up -d postgres
sleep 5
docker compose exec -T postgres psql -U "${POSTGRES_USER:-ayzr}" -d "${POSTGRES_DB:-ayzr}" < database/migrations/001_initial_schema.sql || true
docker compose exec -T postgres psql -U "${POSTGRES_USER:-ayzr}" -d "${POSTGRES_DB:-ayzr}" < database/migrations/002_localization.sql || true
docker compose exec -T postgres psql -U "${POSTGRES_USER:-ayzr}" -d "${POSTGRES_DB:-ayzr}" < database/migrations/003_vps_features.sql || true
echo "[4/5] تشغيل الخدمات الأساسية…"
docker compose up -d central-api nginx
echo "[5/5] Health check…"
sleep 3
curl -fsS http://127.0.0.1:8950/health && echo " ✓ backend"
echo "INSTALL OK — الخطوة التالية: bash infrastructure/scripts/configure.sh"

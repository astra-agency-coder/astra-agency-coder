#!/usr/bin/env bash
# configure.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
echo "1) عدّل .env (DOMAIN_*، بريد حساب الخدمة للوحة)"
echo "2) ظبّط DNS للنطاقات → هذا الخادم"
echo "3) HTTPS: apt install certbot python3-certbot-nginx && certbot --nginx -d ayzr.app -d api.ayzr.app -d app.ayzr.app -d admin.ayzr.app"
echo "4) أنشئ حساب المالك الأول: docker compose exec central-api node scripts/create-owner.js"
echo "5) bash infrastructure/scripts/health-check.sh"

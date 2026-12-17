#!/usr/bin/env bash
# deploy.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
docker compose build && docker compose up -d --no-deps central-api command-center nginx
echo "deployed — لا حذف Volumes ولا بيانات"

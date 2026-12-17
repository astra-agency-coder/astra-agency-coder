#!/usr/bin/env bash
# stop.sh — AYZR VPS operations (موثق في VPS_DEPLOYMENT_GUIDE_AR.md)
set -euo pipefail
cd "$(dirname "$0")/../../.."
docker compose stop   # لا تلمس Volumes — البيانات باقية

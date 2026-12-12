#!/usr/bin/env bash
# AYZR production stack launcher — backend (4000) + admin (3000) + nginx gateway (12000).
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="${ROOT}/logs"
mkdir -p "$LOG_DIR"

start_backend() {
  if pgrep -f "node dist/main.js" >/dev/null; then
    echo "backend already running"; return
  fi
  (cd "$ROOT/backend" && nohup node dist/main.js > "$LOG_DIR/backend.log" 2>&1 &)
  echo "backend started on :4000"
}

start_admin() {
  if pgrep -f "next-server" >/dev/null; then
    echo "admin already running"; return
  fi
  (cd "$ROOT/admin_dashboard" && nohup npm run start -- -p 3000 > "$LOG_DIR/admin.log" 2>&1 &)
  echo "admin started on :3000"
}

start_gateway() {
  if pgrep -x nginx >/dev/null; then
    sudo -n nginx -s reload 2>/dev/null || true
    echo "gateway reloaded on :12000"; return
  fi
  sudo -n nginx 2>/dev/null || nginx
  echo "gateway started on :12000"
}

start_backend
start_admin
start_gateway
sleep 8
echo "--- health ---"
curl -s -o /dev/null -w "backend  /api/health  %{http_code}\n" http://127.0.0.1:4000/api/health || true
curl -s -o /dev/null -w "admin    /login       %{http_code}\n" http://127.0.0.1:3000/login || true
curl -s -o /dev/null -w "gateway  /login       %{http_code}\n" http://127.0.0.1:12000/login || true

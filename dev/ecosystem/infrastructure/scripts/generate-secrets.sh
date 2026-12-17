#!/usr/bin/env bash
# توليد أسرار قوية داخل .env المحلي فقط — لا تُحفظ في الحزمة أبداً
set -euo pipefail
F=".env"
gen() { node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"; }
add() { grep -q "^$1=" "$F" 2>/dev/null || echo "$1=$2" >> "$F"; }
[ -f "$F" ] || { echo "أنشئ .env من env.example أولاً"; exit 1; }
add ACCESS_TOKEN_SECRET "$(gen)"
add JWT_SECRET "$(gen)"
add AYZR_MCP_TOKEN "$(gen)"
add POSTGRES_PASSWORD "$(gen)"
echo "✓ Secrets generated in $F (local only)"

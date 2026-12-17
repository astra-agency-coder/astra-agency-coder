# دليل النشر — DEPLOYMENT_GUIDE_AR.md

## الخيارات

### أ) Docker (موصى به)
```bash
cd docker
export ACCESS_TOKEN_SECRET=$(openssl rand -hex 48)
export REFRESH_TOKEN_SECRET=$(openssl rand -hex 48)
export FCM_PROJECT_ID=… FCM_SERVICE_EMAIL=… FCM_PRIVATE_KEY="…"
export APNS_KEY_ID=… APNS_TEAM_ID=… APNS_KEY_P8="…" APNS_BUNDLE=com.ayzr.user APNS_ENV=production
docker compose up -d --build
```
- حاوية node:20-alpine بصفر اعتماديات، user غير جذر، healthcheck على /health.
- `central-data` volume دائم إلزامي (store/audit/ledger/outbox/files).
- Caddy كوكيل TLS تلقائي (بديل: Nginx + certbot) — مرر WebSocket أيضاً (`Upgrade` headers).

### ب) خادم مباشر
```bash
node src/server.js   # مع pm2/systemd + وكيل TLS
```

## متطلبات ما قبل الإنتاج (قائمة إلزامية)

1. TLS + COOKIE_SECURE — HTTPS فقط عبر الوكيل.
2. أسرار عشوائية جديدة لـACCESS/REFRESH_TOKEN_SECRET.
3. تغيير كلمة مرور المaldoك وأسرار MFA للفريق (rotate-mfa) بعد أول دخول.
4. SEED_ON_BOOT=false بعد أول بذر (أو استخدم بذر إنتاج نظيف بلا بيانات مرجعية).
5. مفاتيح FCM/APNs من الحسابات الرسمية — وتأكد APNS_ENV=production مع بناء App Store.
6. ربط التطبيقات الأربعة: API_BASE_URL/SOCKET_URL في dart-define لكل تطبيق → نفس النطاق المركزي.
7. مراقبة /health (uptime probe) + سجلات [error] + فحص دوري لسلسلتي audit/ledger.

## ربط التطبيقات

| التطبيق | الإعداد |
|---|---|
| AYZR User | `--dart-define=API_BASE_URL=https://api.ayzr.com` + `SOCKET_URL` (أو مهاجم ws — انظر KNOWN_ISSUES) |
| AYZR Analyst | نفس المتغيرات |
| AYZR Support | `API_BASE_URL` → نفس النطاق (مسارات /staff جاهزة) |
| Command Center | اضبط بوابة الإدارة على نفس النطاق (`/api/*`) — لا خادم منفصل |

## التحديثات والترحيل

1. `npm test` (39 اختباراً) قبل كل نشر.
2. أي تغيير مخطط: Backup → Staging → توافق التطبيقات القديمة → Rollback plan → نشر (DATABASE_SCHEMA_AR.md).
3. صفر اعتماديات = التحديث نسخ مجلد + إعادة تشغيل؛ الجلسات بالذاكرة تعني دخولاً جديداً بMFA (سلوك مقصود).

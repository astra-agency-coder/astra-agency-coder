# التشغيل والبناء والنشر — BUILD_AND_DEPLOY_AR.md

## المتطلبات

- **Node.js >= 18 فقط** — لا اعتماديات خارجية، لا خطوة بناء، لا npm install.

## التشغيل المحلي

```bash
npm run seed     # مرة واحدة: بذر البيانات المرجعية + تهيئة سلسلتي التدقيق والقيود
npm start        # الخادم على http://127.0.0.1:8911  (HOST/PORT من الإعدادات)
npm test         # 44 اختباراً رسمياً — خادم معزول لكل ملف اختبار على منافذ 96xx
```

عند أول `npm start` بمخزن فارغ و`SEED_ON_BOOT=true` ينفذ البذر تلقائياً ويطبع:
otpauth URI للمالك (أضفه لتطبيق المصادقة) + أسرار TOTP للفريق المرجعي (مرة واحدة).

## الإعدادات

| الطريقة | الملف | ملاحظة |
|---|---|---|
| بيئة | متغيرات البيئة | للأسرار والنشر — الأولوية الأعلى |
| ملف محلي | `server/config.local.json` | غير مرفوع للـZIP — انسخ من `server/config.example.json` |

المفاتيح المهمة: `PORT, HOST, COOKIE_SECURE, SESSION_IDLE_MINUTES, SESSION_ABSOLUTE_HOURS, ELEVATION_MINUTES, LOGIN_MAX_FAILS, LOGIN_LOCKOUT_MINUTES, STORE_PATH, AUDIT_LOG_PATH, LEDGER_LOG_PATH, SEED_ON_BOOT, DEV_TOTP_HELPER, AYZR_SUPPORT_API_URL, SUPPORT_API_EMAIL, SUPPORT_API_PASSWORD, SUPPORT_API_MFA_CODE`.

## قائمة الإنتاج (Production Checklist)

1. `COOKIE_SECURE=true` (HTTPS) + وكيل عكسي TLS (Nginx/Caddy) يمرر Host وX-Forwarded-For.
2. غيّر كلمة مرور المالك فوراً + أسرار TOTP جديدة (`staff.rotate-mfa` لكل موظف).
3. `DEV_TOTP_HELPER=false` — **إلزامي** (يظهر رمز TOTP على شاشة الدخول عند التفعيل).
4. `SEED_ON_BOOT=false` بعد أول بذر.
5. ضبط `AYZR_SUPPORT_API_URL` وبيانات اعتماد الربط إن توفر الـBackend (API_INTEGRATION_AR.md).
6. النطاق الإداري على subdomain مستقل (مقترح: `admin.ayzr.com`) — غير مرتبط بموقع العميل، ولا تسجيل حسابات ذاتي إطلاقاً.
7. مفاتيح مزودي الدفع في Secret Manager/متغيرات بيئة الخادم — **لا** في القاعدة ولا في الواجهة.

## النشر

```bash
# أي بيئة تشغّل Node: انسخ المشروع (بدون data/ و*.log) ثم:
node server/server.js        # أو pm2/systemd
pm2 start server/server.js --name ayzr-command-center
```

- العملية تشغل HTTP + الواجهة الثابتة من `web/` — لا بناء ولا حزم.
- `data/` يجب أن يكون على وحدة تخزين دائمة (volume) — خسارته تعني خسارة البيانات المرجعية (والسجلات تتطلب نسخاً احتياطياً — BACKUP_AND_RECOVERY_AR.md).
- Zero-downtime: شغّل نسخة جديدة بمنفذ آخر ثم حوّل الوكيل — الجلسات بالذاكرة فيعيد المستخدمون الدخول بـMFA (سلوك أمني مقصود).

## التحديثات

1. شغّل `npm test` قبل أي نشر — 44 اختباراً تغطي المصادقة/الصلاحيات/العمليات/المالية/التدقيق.
2. انسخ الإصدار الجديد، أبقِ `data/` كما هو (متوافق)، أعد التشغيل.
3. راجع CHANGELOG_AR.md لما تغير، وKNOWN_ISSUES_AR.md للقيود المعروفة.

## استكشاف الأخطاء

| العرض | السبب المحتمل | الحل |
|---|---|---|
| المخزن فارغ ورفض التشغيل | SEED_ON_BOOT=false بلا بذر | `npm run seed` |
| `login_locked` | 5 محاولات فاشلة | انتظر 15 دقيقة أو أعد تشغيل الخادم |
| 428 reauth_required على عملية | انتهت نافذة الإعادة (5 دقائق) | أعد التحقق من الواجهة |
| 403 csrf_required بعد إعادة تشغيل الخادم | الجلسة القديمة ماتت | حدّث الصفحة وسجّل الدخول |
| فحص السلسلة valid=false | تلاعب أو تلف ملف سجل | اعزل الخادم فوراً واستعِد من نسخة سليمة |

# AYZR CENTRAL BACKEND — المنظومة الخلفية المركزية

Backend مركزي واحد (Modular Monolith، Node.js ≥18، صفر اعتماديات خارجية) يخدم **التطبيقات الأربعة** بسطوح API مستقلة، مع إبقاء كل تطبيق على واجهته وعقده دون أي تغيير:

| التطبيق | سطح الـAPI | المصدر |
|---|---|---|
| AYZR User | `/auth/*` `/recovery/*` `/banners` `/recommendations*` `/community/*` `/profile*` `/settings` `/support/tickets*` `/analyst/chat/*` `/api/v1/notifications*` `/api/v1/devices` `/disclaimer/*` `/support/channels` `/ads/*` `/market/*` `/stats/*` | عقد مُستخرج حرفياً من كود التطبيق (Endpoints catalog) |
| AYZR Analyst | `/analyst/channel*` `/analyst/audience` `/analyst/recommendations*` (publish/hit-target/secure/targets/hit-sl/close/boost) `/analyst/vip/*` | عقد مُستخرج حرفياً |
| AYZR Support | `/staff/auth/login` → MFA → `/staff/*` (dashboard/users/subscriptions/financial/tickets/audit/reports) | عقد التطبيق القائم |
| AYZR Command Center | `/api/*` (دخول MFA بخطوتين + كوكي HttpOnly/CSRF + elevate) — نفس عقد اللوحة | عقد اللوحة القائمة |

## تشغيل سريع

```bash
npm run seed   # مرة واحدة: بذر مرجعي + تهيئة سلسلتي التدقيق والقيود
npm start      # http://127.0.0.1:8950 (WebSocket: ws://…:8950/ws)
npm test       # 39 اختباراً رسمياً (5 ملفات، خادم معزول لكل ملف)
```

## حسابات التشغيل المرجعي (يُطبع سر TOTP عند البذر)

- المالك: `owner@ayzr.com / Ayzr@Owner#2026`
- الدعم: `manager@ayzr.com` (manager) و `agent@ayzr.com` (agent) — `Ayzr@2026`
- محلل: `khaled.analyst@ayzr.com / Analyst@2026`
- متداول (AYZR Account): `ahmad_trader / Trader@2026`

## أهم قدرات هذا الإصدار

- **AYZR Account**: دخول باسم مستخدم/بريد + كلمة مرور (scrypt ذاكرة-عالية)، **بلا OTP** بقرار المالك، أسئلة استرداد (توحيد إجابات + hash)، Recovery Codes استخدام واحد، رحلة استرداد كاملة لا تكشف وجود الحساب.
- **جلسات مستمرة**: Access 15 دقيقة + **Refresh Rotation** مع كشف إعادة الاستخدام وإبطال العائلة، أجهزة مرتبطة، خروج الكل، إلغاء عند تغيير كلمة المرور/التعليق.
- **محرك إشعارات مركزي (أولوية قصوى)**: Transactional Outbox → Worker دوري → استهداف الجمهور → قوالب → **FCM HTTP v1 / APNs HTTP/2** (محوّلات أصلية بلا اعتماديات) → حالات تسليم صادقة (`queued/submitted/delivered*/opened/failed_final`) — لا `Delivered` بلا تأكيد، ولا `Opened` إلا من التطبيق. Retry بـBackoff، Idempotency، تعطيل ذاتي للتوكنات الميتة، صندوق مستخدم مع Deep Links آمنة.
- **إعلانات/بانرات**: CRUD غير محدود، جدولة، استهداف (باقة/منصة/لغة)، ترتيب، وجهات مُدقّقة (داخلي/ayzr:///**HTTPS فقط** — رفض JS URIs وOpen Redirect)، تحليلات ظهور/نقرات/CTR.
- **إخلاء مسؤولية**: نسخ إصدارات، قبول واحد لكل إصدار مربوط بالحساب المركزي، إحصائيات تغطية.
- **قنوات الدعم**: Telegram/WhatsApp من إعدادات المالك مع تحقق صارم (`t.me/username`, `wa.me/E164`) وترتيب ونص مساعد — لا ثوابت في الكود.
- **التوصيات**: دورة حياة كاملة من الخادم (publish/tp1/tp2/tp3/secure/targets/sl/close) مع أحداث سلم زمني + إشعارات مستهدفة + بث WebSocket حي.
- **حماية مركزية**: RBAC على الخادم لكل بوابة، تدقيق Append-Only بسلسلة hash، سجل مالي ثابت بسلسلة hash (التصحيح بقيد منفصل)، Rate Limiting شامل، رؤوس أمان.

## التوثيق — `DOCUMENTATION/`

`ARCHITECTURE` · `DATABASE_SCHEMA` · `API_DOCUMENTATION` · `AUTHENTICATION_GUIDE` · `NOTIFICATION_SYSTEM` · `NOTIFICATION_TROUBLESHOOTING` · `ADVERTISEMENT_SYSTEM` · `DISCLAIMER_SYSTEM` · `SUPPORT_INTEGRATION` · `PERMISSIONS_MATRIX` · `SECURITY_GUIDE` · `DEPLOYMENT_GUIDE` · `BACKUP_AND_RECOVERY` · `LOAD_TEST_REPORT` · `CHANGELOG` · `KNOWN_ISSUES` — كلها بالعربية ومطابقة للمنفذ فعلاً.

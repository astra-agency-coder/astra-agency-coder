# عمليات الربط الموجودة فعلاً — API_INTEGRATION_AR.md

هذه الوثيقة تجيب بدقة: **ما المتصل فعلاً الآن؟ وما المطلوب من Backend للوظائف المتبقية؟** لا تُختلق أي نقطة نهاية غير موجودة.

## 1. المتصل فعلاً اليوم

### 1.1 الربط الاختياري بالـBackend الحالي (Support Staff API)

عند ضبط `AYZR_SUPPORT_API_URL` (+ `SUPPORT_API_EMAIL/PASSWORD/MFA_CODE`) تنتقل وحدات محددة لقراءة البيانات **الحية** من الـBackend الحالي عبر `server/lib/upstream.js` — بنفس العقد الموثق في مشروع AYZR Support:

| الاستخدام | المسار المستخدم | الحالة |
|---|---|---|
| جلب تذاكر الدعم الحية في شاشة الدعم | `GET /staff/tickets` | جاهز — مع ذاكرة 30 ثانية وإعادة دخول تلقائية عند انتهاء التوكن |
| شارة مصدر البيانات في الواجهة | — | تعرض `upstream_live` أو `reference_store` دائماً |

المسارات الأخرى للـBackend الحالي (dashboard/users/subscriptions/financial) متاحة في `upstream.fetchUpstream(path)` للاستهلاك المباشر عند الحاجة — تُستخدم اليوم في القراءات المذكورة أعلاه مع fallback آمن إلى المخزن المرجعي عند فشل الربط (بلا بيانات مختلقة).

### 1.2 سلوك المخزن المرجعي

بدون ربط، تعمل كل الشاشات على `data/store.json` — بيانات مرجعية بنفس عقد منظومة AYZR للاختبار والتشغيل والعرض. **ليست بيانات إنتاج ولا تُستخدم كذلك.**

## 2. العمليات الموثقة كـ«مطلوب من Backend» (ترفض بأمانة 501 حتى توفرها)

| الوظيفة في الواجهة | المطلوب من Backend | حالة الخادم اليوم |
|---|---|---|
| إنهاء جلسات مستخدم نهائي | `POST /staff/users/{id}/sessions/terminate` على Backend المستخدمين | يرفض 501 `backend_endpoint_missing` ويُدقِّق العملية كـ`blocked_missing_upstream` |
| طلب مزامنة يدوية لبيانات السوق | `POST /market/sync` على Backend بيانات السوق | يرفض 501 — ولا يغير دورات المزامنة أبداً |

القاعدة: **عند توفر النقطة** أضف منطق الاستدعاء في الملف الموثق (users.js / market.js حيث وضعت التعليق) — الواجهة والصلاحيات والتدقيق جاهزة ولا شيء آخر يتغير.

## 3. ما تضيفه Command Center للعقد (إضافات غير مدمرة)

نقاط `/api/*` الجديدة خاصة بلوحة القيادة ولا تمس عقد التطبيقات الحالي:

- مصادقة المالك والموظفين: `/api/auth/*` (خطوتان + MFA + elevate + dev-totp للتطوير فقط).
- كل الوحدات A–O كما في OWNER_GUIDE (قراءة/كتابة موثقة).
- سلسلتا سلامة: `/api/security/audit/verify` و`/api/finance/ledger/verify`.
- التصدير: CSV للمعاملات والتدقيق (بصلاحيات + تدقيق).

**لا تعدل Command Center أي عقد قائم في منظومة AYZR** — كل الحقول والمستويات والحالات مستخدمة كما هي.

## 4. خارطة نقاط Command Center (مختصر — المصدر: server/routes/)

```
auth        POST /api/auth/login | mfa | logout | elevate | password      GET /api/auth/me | dev-totp
overview    GET  /api/overview/dashboard | services | analytics | activity | quick-actions
            GET  /api/search?q=
users       GET/PATCH /api/users[/:id]   POST /api/users/:id/suspend|restore|terminate-sessions
staff       GET/POST/PATCH /api/staff[/:id[/terminate-sessions|/rotate-mfa]]   GET/POST/PATCH /api/roles[/:id]
analysts    GET/POST/PATCH /api/analysts[/:id]   GET/POST /api/recommendations[/:id]
commerce    GET/PATCH /api/plans[/:id]   GET /api/subscriptions[/renewals]   POST /api/subscriptions/activate | :id/state
            GET /api/finance/overview|transactions[/:id]|reports|ledger[/verify]  POST /api/finance/transactions/:id | ledger/adjustment
            GET/PATCH /api/finance/providers[/:id[/test]]
support     GET /api/support/dashboard|tickets[/:id]|templates|performance   POST /api/support/tickets/:id/messages|notes|assign|status
mcp         GET /api/mcp/overview|clients|tokens|logs   POST /api/mcp/clients/:id/revoke | tokens | tokens/:id/revoke|rotate|limits   PATCH /api/mcp/limits
market      GET /api/market/overview|sync-history|news   POST /api/market/sync/trigger (501 موثق)
notifications  GET/PATCH /api/notifications/templates[/:id]  POST /api/notifications/preview|send  GET /api/notifications/campaigns|deliveries|inbox
operations  GET /api/ops/health|backups   POST /api/ops/backups/run | /api/ops/maintenance
platform    GET/PATCH /api/content/:section[/:id[/publish|hide]]   GET/POST/PATCH /api/apps/*
            GET /api/settings   PATCH /api/settings/:key   GET /api/security/overview|login-history|audit[/verify|/export.csv]  POST /api/security/audit/export | sessions/:sid/revoke
```

## 5. قواعد الاتصال

- كل الطلبات: كوكي جلسة HttpOnly + `X-CSRF-Token` للمغيّر + فحص Origin.
- كل استجابة خطأ موحدة: `{ message: <code>, ...تفاصيل }` برموز ثابتة (unauthorized/forbidden/csrf_required/reauth_required/reason_required/...).
- الربط upstream لا يخزن بيانات اعتماده في الكود — من الإعدادات فقط.

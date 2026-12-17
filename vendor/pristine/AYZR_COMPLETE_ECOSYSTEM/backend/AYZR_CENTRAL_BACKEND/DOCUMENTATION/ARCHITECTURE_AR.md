# معمارية AYZR Central Backend — ARCHITECTURE_AR.md

## القرار المعماري

**Modular Monolith** بوحدة واحدة تشغل أربع بوابات API مستقلة فوق مصدر بيانات مركزي واحد. الاختيار: بيئة التشغيل الحالية Node.js ≥18 بلا سجل حزم خارجي → **صفر اعتماديات** يعني: نشر بنسخ مجلد، سطح هجوم اعتماديات = صفر، وتوافق فوري مع عقد التطبيقات القائمة. مسار الإنتاج الكامل (PostgreSQL + Redis + BullMQ) موثق عبر `migrations/001_initial_schema.sql` — نقطة الترحيل هي طبقة المستودعات فقط (`src/core/store.js`) دون لمس البوابات أو المنطق.

## البوابات الأربع على خادم واحد

```
                       ┌────────────────────────────┐
 AYZR User ───────────▶│ /auth /recovery /banners    │
 (متداول)              │ /recommendations /api/v1/*  │
 AYZR Analyst ────────▶│ /analyst/*                  │
 (محلل)        ───────▶│                AYZR Central │──▶ Audit Chain (append-only)
 AYZR Support ────────▶│ /staff/*                    │──▶ Financial Ledger (append-only)
 (موظف)                │                    Backend  │──▶ Notification Engine (Outbox→Workers→FCM/APNs)
 AYZR Command Center ─▶│ /api/* (كوكي+CSRF+MFA)      │──▶ WebSocket Hub (RFC-6455)
                       └────────────────────────────┘
```

## الطبقات

| الطبقة | الملفات | المسؤولية |
|---|---|---|
| HTTP core | `src/core/http.js` | رؤوس أمان، CORS مقيّد، استجابات موحدة، ترقيم من الخادم، CSV |
| التشفير | `src/core/crypto.js` | scrypt، توحيد إجابات الاسترداد، Access HMAC، TOTP، APNs JWT |
| الجلسات | `src/core/sessions.js` | Rotation + كشف إعادة استخدام + إبطال عائلي |
| الحماية | `ratelimit.js` `rbac.js` `validate.js` | حدود المعدل، الأدوار، دقة المدخلات |
| الثقة | `audit.js` `ledger.js` | سلسلتا SHA-256 append-only |
| الحيوية | `ws.js` | WebSocket RFC-6455: غرف traders/vip/user:/analyst:/staff |
| الإشعارات | `modules/notifications/` | Outbox → Worker → FCM/APNs → صندوق → Opened |
| التوصيات | `modules/recommendations/service.js` | دورة الحياة الكاملة من الخادم |
| البوابات | `src/gateway/` user/analyst/staff/admin×4 | أسطح الـAPI الأربعة — كل حارس صلاحية محلي لبوابته |
| التشغيل | `server.js` `seed.js` | التوصيل، ترتيب البوابات، العاملون الدوريون |

## قواعد معمارية حاكمة

1. **Backend = مصدر الحقيقة**: لا تطبيق يقرر اشتراكاً أو دفعة أو صلاحية محلياً — القرارات الحساسة كلها نقاط نهاية خادم (مُختبر: تفعيل من اللوحة ينعكس في التطبيق خلال ثوانٍ عبر إشعار+WS).
2. **استقلالية التطبيقات**: كل بوابة تعلن مساراتها وحارسها الخاص؛ مسار لا يخصها تمرّه للبوابة التالية (وُجد خلل تاريخي في هذا التمرير وأصلح وأُختبر).
3. **عقود التطبيقات لا تُكسر**: كل شكل استجابة مطابق لـfromJson في كود التطبيقات (`user_model.dart`، `recommendation_model.dart`، `staff_models.dart`…) مع مفاتيح بديلة مدعومة.
4. **سلسلتا ثقة خارج المخزن**: audit.log وledger.log append-only — أي تعديل يكسر hash ويكشفه فحص السلامة.
5. **العملات منفصلة أبداً** في أي تجميع مالي.
6. **الص candor**: بدون إعدادات FCM/APNs تُسجل حالات فشل نهائي حقيقية (`no_provider_configured`) — لا ادعاء تسليم.

## التوسع

- أفقياً: نسخ الخدمة خلف موازن + Redis للجلسات المشتركة (نقطة واحدة في `sessions.js`).
- قاعدة البيانات: migrations/001 — مع فهارس جاهزة لاستعلامات التطبيقات (pending/audience/expiry/unread).
- الإشعارات: Workers متعددة بنفس `processOne()` (آمنة على نسخة Postgres بـ`FOR UPDATE SKIP LOCKED`).

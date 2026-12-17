# مخطط قاعدة البيانات — DATABASE_SCHEMA_AR.md

المرجع الكامل: `migrations/001_initial_schema.sql` (PostgreSQL 14+). طبقة التشغيل المرجعية JSON تحافظ على نفس العقد حرفياً.

## مجموعات الجداول

### الهوية المركزية
- `accounts` — هوية واحدة لكل فرد (username فريد بقيود، role: trader/analyst/staff/owner، password_salt+hash، mfa_secret إلزامي للغير متداولين، recovery_email غير موثق عمداً).
- `devices` / `push_tokens` — أجهزة ورموز FCM/APNs (UNIQUE account+platform+token، active يُعطّل ذاتياً عند invalid).
- `sessions` — refresh_hash فقط (SHA-64)، `family` لكشف إعادة الاستخدام، revoked/replaced_by/reused_detected.
- `recovery_questions` (answer_salt+hash، الإجابة لا تُعرض لأحد) / `recovery_codes` (code_hash، used) / `recovery_attempts` (مراقبة مشبوهات) / `password_resets` (token_hash، انتهاء 15 دقيقة).

### المنظومة
- `users_profiles` — ملف المتداول (public_id فريد AYZ-xxxxx، tier: free/pro/vip).
- `plans` — ثلاث خطط فقط + `history` JSONB لسجل تعديلات السعر.
- `subscriptions` — دورة الحياة (active/suspended/expired/cancelled) مع فهارس expiry للمتنتهي قريباً.
- `transactions` — عقد الدفع/التعبئة القائم (network/timeline/correlation_id) + فهرس pending لقائمة التحقق.
- `recommendations` — كامل حقول تطبيق المستخدم (watermark/likes/registrations/audience/timeline JSONB) + فهارس audience وcreated_at.

### الدعم والمحادثات
- `tickets` + `ticket_messages` (author: user/staff/**note** — الملاحظة الداخلية لا تُسلَّم للمستخدم أبداً).
- `vip_conversations` + `vip_messages` (read_by_analyst).

### محرك الإشعارات
- `notification_events` — Transactional Outbox: `idempotency_key UNIQUE`، state machine (created→queued→processing→retry_wait→done/failed)، `next_attempt_at` للـBackoff.
- `notifications` — صندوق المستخدم + سجل التسليم: `dedup_key UNIQUE` (حدث+مستخدم)، delivery_status مع فصل صادق (queued/submitted/delivered/opened/failed_final)، opened_at من التطبيق.

### الإعلانات
- `banners` (schedule JSONB + targeting JSONB + cta_kind مقيّد) / `ad_events` (impression/click + platform) — فهارس للتحليلات.

### إخلاء المسؤولية
- `disclaimer_versions` / `disclaimer_consents` (UNIQUE account+version — قبول واحد لكل إصدار).

### الثقة والإعدادات
- `audit_log` و`financial_ledger` — **محميتان بمشغّلات قاعدة بيانات** تمنع UPDATE/DELETE نهائياً (append-only بنيوياً لا منطقياً فقط).
- `settings` (history JSONB للقيم السابقة) / `support_channels_config` / `feature_flags` / `app_products` / `mcp_tokens` / `mcp_clients`.

## قواعد سلامة معتمدة

1. Foreign Keys كاملة مع ON DELETE CASCADE حيث يلزم.
2. CHECK constraints على كل enum (status/tier/type/network/…) — الحالات غير الشرعية تُرفض من القاعدة.
3. UNIQUE: username، recovery_email، public_id، idempotency_key، dedup_key، (account,version) للموافقات.
4. **لا حذف ولا إعادة ضبط**: سياسة الاحتفاظ تمنع حذف المستخدمين/المدفوعات/التوصيات؛ الصندوق فقط يقص وفق retention (200/90يوم).
5. بروتوكول أي Migration إنتاجية: Backup → Staging → اختبار توافق التطبيقات القديمة → خطة Rollback → نشر بنافذة معلنة.

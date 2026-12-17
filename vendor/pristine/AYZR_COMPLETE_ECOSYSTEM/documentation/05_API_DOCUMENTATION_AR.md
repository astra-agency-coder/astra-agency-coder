# توثيق الـAPI — API_DOCUMENTATION_AR.md

كل الاستجابات JSON موحدة. المصدر الكامل للحقول: كود البوابات في `src/gateway/` والاختبارات في `tests/` (أمثلة حية).

## 1) بوابة AYZR User

### المصادقة والجلسة
| المسار | النوع | المدخلات | الاستجابة |
|---|---|---|---|
| `POST /auth/register` | عام | `{username,name,email,password,confirm_password?,phone,country,security_questions[≥2],device_id?,platform?}` | `{access_token,refresh_token,token,user,recovery_codes[6],notices[]}` — **بلا OTP**، notices توضح أن البريد غير موثق |
| `POST /auth/login` | عام | `{username\|email,password,device_id?,platform?}` | `{access_token,refresh_token,token,user}` — نفس 401 للخطأين (لا كشف وجود) |
| `POST /auth/refresh` | عام | `{refresh_token}` | زوج جديد (Rotation) — `401 refresh_reuse_detected` يبطل العائلة |
| `GET /auth/me` | Bearer | — | `{user{id,name,email,username,tier,role,public_id,renewal_date,has_ayzr_account,email_verified:false}}` |
| `POST /auth/logout` / `POST /auth/logout-all` | Bearer | — | إبطال الجلسة/كل الأجهزة |
| `GET /auth/devices` · `DELETE /auth/devices/:id` | Bearer | — | أجهزة الجلسات النشطة |
| `POST /auth/password/change` | Bearer | `{current_password,new_password}` | يبطل بقية الجلسات ويبقي الحالية |
| `POST /auth/recovery-codes/regenerate` | Bearer | — | 6 أكواد جديدة (القديمة تبطل) |

### استرداد الحساب (بلا OTP)
`POST /recovery/questions {username}` → `{questions[]}` (استجابة موحدة للموجود وغير الموجود) →
`POST /recovery/verify {username,answers[]}` → `{recovery_token}` أو 401 `recovery_failed` موحد (قفل بعد 5/5د) →
`POST /recovery/code {username,code}` (بديل الأكواد — استخدام واحد) →
`POST /recovery/reset {recovery_token,new_password}` → يبطل كل الجلسات.

### المحتوى والتغذية
- `GET /banners` — نشط ضمن الجدولة والاستهداف (tier/platform من X-Platform، language) مرتب بـorder.
- `POST /ads/impression` و `POST /ads/click {banner_id}` — قياس حقيقي.
- `GET /recommendations` / `GET /recommendations/:id` — مفلترة بالجمهور، حقول مطابقة لـRecommendationModel (status: active/tp1/tp2/tp3/sl/closed/be_secured/be_hit).
- `POST/DELETE /recommendations/:id/like|register`.
- `GET /community/top` · `/community/me` · `/profile` · `/profile/performance` · `GET/PUT /settings`.
- `GET/POST /support/tickets` · `GET /support/tickets/:id` (الملاحظات الداخلية مستبعدة) · `POST /support/tickets/:id/messages`.
- `GET/POST /analyst/chat/messages` (VIP فقط).
- `GET /market/session` · `/news/upcoming` · `/stats/platform`.

### الإشعارات والأجهزة وإخلاء المسؤولية والقنوات
- `GET /api/v1/notifications?unread=true` · `POST /api/v1/notifications/:id/(read|opened)` · `POST /api/v1/notifications/read-all`.
- `GET/POST /api/v1/devices` (تسجيل push_token لكل منصة).
- `GET /disclaimer/current` (`requires_acceptance`) · `POST /disclaimer/accept` (مرة لكل إصدار).
- `GET /support/channels` — روابط `t.me/…` و`wa.me/…` جاهزة من إعدادات المالك + helper_text_ar.

## 2) بوابة AYZR Analyst (Bearer بدور analyst)
- `GET /analyst/me` · `GET/PUT /analyst/audience {audiences[]}`.
- `GET /analyst/channel` · `POST /analyst/channel/message {text≤4000,audiences[]}` → إشعار مستهدف + WS.
- `POST /analyst/recommendations {direction,entry,tp1..3,sl,audiences[],note}` → توصية + حدث إشعار + WS `recommendation:new`.
- `POST /analyst/recommendations/:id/hit-target {target:1|2|3}` · `/secure {price}` · `PUT /targets {tp1,tp2?,tp3?,sl}` · `/hit-sl` · `/close` · `POST /boost {likes,registrations}` — كل تحديث: سلم أحداث + إشعار + WS؛ المغلقة ترفض أهدافاً جديدة بـ409.
- `GET /analyst/vip/conversations` · `GET/POST /analyst/vip/conversations/:id/messages`.

## 3) بوابة AYZR Support (MFA إلزامي)
- `POST /staff/auth/login {email,password}` → `{mfaTicket}` · `POST /staff/auth/mfa/verify {mfaTicket,code}` → `{token,staff}`.
- `GET /staff/dashboard|activity|users[/:id]|subscriptions|financial/(transactions[/:id]|summary)|tickets[/:id]|reply-templates|notifications|audit|reports` · `POST /staff/subscriptions/activate|suspend` · `POST /staff/financial/transactions/:id` (confirm/reject — لا تعديل سجلات أصلية) · `POST /staff/tickets/:id/(messages|notes|assign|status)`.
- الصلاحيات: agent/operator/manager — مطبقة على الخادم (agent بلا مالية/تدقيق).

## 4) بوابة Command Center (كوكي + CSRF + MFA + elevate)
- `POST /api/auth/login` → `{mfaTicket}` · `POST /api/auth/mfa` → كوكي `ayzrcc_sid` + `{account,csrf}` · `GET /api/auth/me` · `POST /api/auth/elevate` (نافذة 5 دقائق) · `POST /api/auth/logout`.
- كل مغيّر: `X-CSRF-Token` + فحص Origin.
- الوحدات: `overview/(dashboard|services|analytics عبر activity|quick-actions)` · `search?q=` · `users` (list/detail/PATCH موثق/suspend/restore/terminate-sessions) · `plans PATCH` (حساسة) · `subscriptions/(activate|:id/state|renewals)` · `finance/(overview|transactions[/:id verify]|ledger[/verify|/adjustment]|providers[/test]|reports)` · `support/*` · `analysts/:id PATCH` · `recommendations/:id (admin_close|admin_note)` · `mcp/*` · `market/*` · `notifications/(templates|preview|send|campaigns)` · `content/:section` · `apps/(products|flags|configs)` · `staff` + `roles` · `security/(overview|login-history|sessions/:sid/revoke|audit[/verify|/export])` · `settings/:key PATCH` · `ops/(health|backups/run|maintenance)`.
- الإضافات الجديدة: `api/ads/banners` CRUD + `api/ads/analytics` · `api/disclaimer/versions` + `api/disclaimer/stats` · `api/support/channels PATCH`.

## رموز الأخطاء الثابتة
`unauthorized(401) · forbidden(403) · csrf_required/origin_rejected(403) · reauth_required(428) · reason_required(400) · rate_limited/login_locked(429) · invalid_credentials · username_taken(409) · payment_not_confirmed(409) · provider_not_configured(409) · backend_endpoint_missing(501) · no_provider_configured (في سجلات التسليم)`

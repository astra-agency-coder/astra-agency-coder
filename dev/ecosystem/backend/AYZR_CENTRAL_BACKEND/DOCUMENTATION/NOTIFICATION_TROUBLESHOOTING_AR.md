# تشخيص الإشعارات — NOTIFICATION_TROUBLESHOOTING_AR.md

## أين أنظر أولاً

1. `GET /health` → `notifications{sent,failed,queued}` — queued تزايد باستمرار = العامل متوقف أو الطابور مسدود.
2. `data/outbox.jsonl` — سجل الأحداث (event_created/event_processed) بترتيب زمني.
3. `notifications[].delivery` في المخزن — الحالة والسبب لكل إشعار/مستخدم.

## جدول الأسباب والحلول

| العرض | السبب المحتمل | التشخيص والحل |
|---|---|---|
| الكل failed_final `no_provider_configured` | FCM/APNs غير مهيأين | املأ مفاتيح البيئة (FCM_PROJECT_ID/SERVICE_EMAIL/PRIVATE_KEY أو APNS_*) وأعد التشغيل — النظام لن يدّعي تسليماً قبلها |
| failed_final `no_active_device_tokens` | المستخدم لم يسمح بالإشعارات أو لم يسجل الجهاز | تأكد من رحلة طلب الإذن في التطبيق + `POST /api/v1/devices` بعد الإذن |
| failed_final `fcm_404/410` | توكن Unregistered (حذف التطبيق/توكن قديم) | يُعطّل ذاتياً (push_tokens.active=false) — سيصل عبر التوكن الصحيح إن وجد |
| failed_final `apns_403/410` | مفتاح p8/Bundle خاطئ أو توكن ميت | تحقق من APNS_KEY_ID/TEAM_ID/BUNDLE والبيئة (sandbox/production) |
| failed_final `provider_error:*:network` بعد 4 محاولات | حظر صادر نحو fcm.googleapis.com / api.push.apple.com | افتح 443 صادر؛ افحص عبر curl |
| queued لا تتحرك | العامل متوقف (عملية معلقة) أو next_attempt_at مستقبلي | راقب السجل؛ Backoff 2s→8s→30s→120s ثم نهائي |
| إشعار مكرر | غير ممكن — dedup_key UNIQUE (مُختبر) | إن ظهر: افحص عدم تمرير idempotencyKey مختلف لنفس الحدث |
| Push وصل لكن لا صوت/أهمية | الأولوية normal | أحداث التوصيات والSL والرسائل high تلقائياً — تحقق من قناة Android `ayzr_recommendations` |
| المستخدم يشكو بعدم الوصول والإدارة ترى submitted | المزود قبل الطلب والجهاز لم يعرضه (Doze/شبكة) | هذا طبيعي — Submitted ≠ وصول مضمون؛ أثر Opened يظهر عند فتح المستخدم |
| تأخر وصول |

## زمن التسليم ومراقبته

كل إشعار يحمل: createdAt (إنشاء الحدث) → sentAt (إرسال للمزود) → deliveredAt (تأكيد موثوق عند توفره) → openedAt (فتح المستخدم). راقب فرق createdAt↔sentAt كقياس صحة الطابور (هدف تشغيلي: ثوانٍ).

## قائمة فحص Android

- إذن POST_NOTIFICATIONS مطلوب من API 33 — رحلة الشاشة في التطبيق تغطيه.
- القناة `ayzr_recommendations` مهمة — إن كانت معطلة من المستخدم لن يظهر الصوت/الأهمية.
- Battery optimization قد يؤخر — لا تطلب تجاوز الحماية إلا بمسوغ حقيقي وشرح صريح.

## قائمة فحص iOS

- بيئة APNs (sandbox/production) يجب أن تطابق نوع البناء.
- الشهادة/المفتاح p8 مربوط بنفس Team ID وBundle ID.
- رفض المستخدم: لا Push — اعرض رابط فتح إعدادات النظام من داخل التطبيق.

## حدود صريحة

لا يوجد ضمان وصول فوري 100% — أنظمة التشغيل قد تؤخر أو تكتم، والمزود يضمن التسليم للجهاز لا للمستخدم. لهذا صُممت الحالات بتقسيم Submitted/Delivered/Opened بدقة، وكل الأرقام المعروضة للمالك مشتقة من هذه الحالات الحقيقية فقط.

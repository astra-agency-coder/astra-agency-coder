# نظام الإشعارات المركزي — NOTIFICATION_SYSTEM_AR.md

## التدفق المعتمد (طبقات الموثوقية)

```
عملية في Backend (نشر توصية / TP1 / رد دعم / تفعيل اشتراك / رسالة محلل / إعلان مستهدف)
  └─▶ emit(type, targeting, {title, body, deepLink, idempotencyKey})   ← Transactional Outbox
      ▶ outbox.jsonl (سجل فوري بعد نجاح العملية — يمنع فقدان الحدث)
  └─▶ Worker دوري (350ms) → resolveTargets (accountIds/audience) → قالب
      ▶ إنشاء إشعار صندوق لكل مستخدم (dedup_key = event:user يمنع التكرار)
  └─▶ dispatchPush → لكل جهاز نشط → FCM HTTP v1 / APNs HTTP/2
      ▶ تسجيل الحالة الصادقة لكل توكن + إعادة محاولة Backoff (2s/8s/30s/120s)
  └─▶ التطبيق: Push أثناء الخلفية/الإغلاق + صندوق داخل التطبيق + WS فوري (notification:new)
```

## مصادر الإشعارات المدعومة

| المصدر | الأنواع | الأولوية |
|---|---|---|
| توصية جديدة BUY/SELL | `recommendation_new` | high |
| TP1/TP2/TP3 | `recommendation_tp` | high |
| تأمين الصفقة / BE | `recommendation_secure` / `recommendation_update` | high / normal |
| ضرب SL | `recommendation_sl` | high |
| إغلاق/تحديث حالة | `recommendation_update` | normal |
| رسالة المحلل/القناة | `analyst_message` | high |
| رد الدعم / حالة تذكرة | `support_reply` / `ticket_status` | normal |
| اشتراك: تفعيل/إيقاف/قرب انتهاء | `subscription_activated` / `subscription_suspended` | normal |
| إعلان مستهدف | إشعار عبر الحملة عند وجود موافقة مناسبة | normal |

## حالات التسليم الصادقة (قسم 19)

`created → queued → submitted (قبول المزود) → delivered (فقط بتأكيد موثوق من المزود) → opened (حدث فتح من التطبيق) / failed_final (بسبب نهائي)` + `retry_wait` بين المحاولات.

- قبول FCM/APNs للطلب = **Submitted** فقط — لا يثبت المشاهدة.
- **Opened** لا يُسجل إلا من `POST /api/v1/notifications/:id/opened` من التطبيق (Push tap أو فتح الصندوق) — حتى لو فشل Push، فتح الصندوق داخل التطبيق حقيقة مستقلة تُسجل opened مع بقاء failureReason محفوظاً.
- بدون إعدادات مزود: `failed_final + no_provider_configured` (نهائي بلا إعادة محاولة) — لا ادعاء وصول.

## Idempotency ومنع التكرار

- `idempotencyKey` لكل حدث (مثال: `rec_publish:rec-123`، `ticket_reply:tk-1:m-9`) — UNIQUE في Outbox.
- `dedup_key = eventId:accountId` — UNIQUE في الصندوق: إعادة معالجة العامل لا تكرر الإشعار (مُختبر).

## إدارة رموز الأجهزة

- `POST /api/v1/devices {platform, push_token, device_id}` — تسجيل/تحديث (Idempotent).
- توكن ميت (FCM UNREGISTERED/404/410، APNs 410/403) → **تعطيل ذاتي فوري** مع آخر خطأ، ولا يعاد إرسال إليه.
- صندوق المستخدم: ترقيم، unread، read/opened/read-all، قص تلقائي (آخر 200 أو أقدم من 90 يوم).

## أزرار وواجهة التطبيق (قسم 12-13)

رحلة طلب الإذن: شاشة شرح (فائدة الإشعارات للتوصيات والصفقات) → إذن نظام التشغيل → تسجيل Device Token وربطه بالحساب → قناة Android مخصصة `ayzr_recommendations` بأولوية HIGH للأحداث المهمة فقط. الرفض لا يعطل التطبيق — صندوق الإشعارات الداخلي يعمل دائماً وشرح التفعيل لاحقاً من إعدادات النظام. لا Foreground Service ولا تجاوز قيود بطارية.

## القياس

`GET /health` يعرض إحصاءات sent/failed/queued، وكل حدث يحمل أزمنة created/processed/sent/opened لقياس زمن التسليم العملي — **ولا ادعاء وصول فوري 100%**: أنظمة التشغيل والشبكات وإعدادات الأجهزة قد تؤخر أو تمنع (موثق في NOTIFICATION_TROUBLESHOOTING_AR.md).

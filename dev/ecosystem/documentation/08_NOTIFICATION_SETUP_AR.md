# 08 — إعداد الإشعارات خطوة بخطوة — NOTIFICATION_SETUP_AR.md

## 1) Firebase / FCM (Android) — المشروع المرفق `YOUR-PROJECT`

### أ. تصحيح تطابق الحزمة (إلزامي — دقيقة واحدة في Firebase Console)
الملف المرفق `google-services.as-provided.json` مسجَّل لحزمة `io.goldintelligence.gold_intelligence_mobile` بينما التطبيق `com.ayzr.ayzr_user_app`:
1. Firebase Console → مشروع **YOUR-PROJECT** → ⚙ Project settings → **Your apps** → Add app → **Android**.
2. الحزمة: `com.ayzr.ayzr_user_app` → Register → Download `google-services.json`.
3. ضع الملف في: `applications/AYZR_USER_MOBILE/android/app/google-services.json`.
4. لا تعديل Gradle إضافي: إضافة `com.google.gms.google-services` **مربوطة شرطياً** بوجود الملف (بناء رشيق دون الملف، وPush فور إضافته).

### ب. ربط الخادم بمفتاح حساب الخدمة (FCM HTTP v1)
- Firebase Console → Project settings → **Service accounts** → Generate new private key → **(فعلتموه: ملف YOUR-PROJECT-firebase-adminsdk-fbsvc-…json)**.
- **قاعدة صارمة**: الملف على الخادم فقط (خارج المستودعات/الـZIP). اربطه:
```bash
export FCM_PROJECT_ID=YOUR-PROJECT
export FCM_SERVICE_EMAIL=firebase-adminsdk@YOUR-PROJECT.iam.gserviceaccount.com
export FCM_PRIVATE_KEY="$(node -e "console.log(JSON.parse(require('fs').readFileSync('/secure/YOUR-SERVICE-ACCOUNT-FILE.json','utf8')).private_key)")"
```
- تأكد من تفعيل **Cloud Messaging API (V1)** في Console (Server settings).
- تأكد من دور الحساب: **Firebase Cloud Messaging API Admin**.

### ج. ما يحدث تلقائياً بعدها في التطبيق (كود مدمج)
رحلة الإذن (شاشة شرح → إذن OS → تسجيل الجهاز) عبر `PushService` + قناة `ayzr_recommendations` (أولوية عالية) + عرض الإشعار في Foreground عبر `flutter_local_notifications` + Background handler للنظام + Deep Links: `ayzr://recommendation/<id>` و`/vip-chat` و`/support`.

## 2) APNs (iOS)
1. Apple Developer → Keys → APNs Auth Key (p8) → سجّل Key ID + Team ID.
2. Firebase Console → أضف تطبيق iOS بحزمة AYZR → اربط مفتاح p8 في Cloud Messaging settings.
3. الخادم: `APNS_KEY_ID` / `APNS_TEAM_ID` / `APNS_KEY_P8` / `APNS_BUNDLE=com.ayzr.ayzr_user_app` / `APNS_ENV` (sandbox للتجربة ثم production).
- القالب: `notification_system/ios/apns-env.example.txt`.
- **لم يُختبر على جهاز Apple حقيقي** — بيئة Apple غير متاحة هنا (موثق في 09 و19).

## 3) Web Push (نسخة الويب)
مشروع User Web غير مرفق. عند توفره: VAPID keys ثم Service Worker + `/api/v1/devices` (platform=web) — القالب: `notification_system/web/webpush-setup.example.md`.

## 4) التحقق بعد الإعداد
1. شغّل الخادم → `/health` ثم أرسل توصية من تطبيق المحلل.
2. Android بجهاز حقيقي: يجب ظهور الإشعار في الخلفية والمغلق، والضغط يفتح صفحة التوصية، وسجل التسليم في صندوق الخادم يتحول `submitted→opened`.
3. لو بقي `no_provider_configured` → متغيرات البيئة لم تصل للعملية (أعد التشغيل).

## قائمة الأمان النهائية للإشعارات
- لا مفتاح خدمة ولا p8 داخل أي مستودع أو ZIP ✓ (تُقرأ من البيئة).
- التوكنات تُدار مركزياً وتُعطَّل ذاتياً عند الميتة ✓.
- لا Foreground Service ولا تجاوز قيود بطارية — Push هو الوسيلة ✓.

# قوالب إعداد مزودي الإشعارات — بلا أسرار

## 1) Firebase / FCM (Android)

**ملاحظة حاسمة — عدم تطابق الحزمة:**
ملف `google-services.as-provided.json` (كما أرسلته من Firebase Console) مسجَّل لحزمة:
`io.goldintelligence.gold_intelligence_mobile`

بينما تطبيق AYZR User Mobile مبني بحزمة:
`com.ayzr.ayzr_user_app`

**خطوات التصحيح (المالك، دقيقة واحدة داخل Firebase Console):**
1. افتح Firebase Console → مشروع `YOUR-PROJECT` → إعدادات المشروع → تطبيقاتك.
2. «إضافة تطبيق Android» حزمة `com.ayzr.ayzr_user_app` (بدون SHA-179 إلا إن رغبت بالتوقيع الرسمي).
3. حمّل `google-services.json` الجديد وضعه في:
   `applications/AYZR_USER_MOBILE/android/app/google-services.json`
   — سيمكّن إضافة `com.google.gms.google-services` تلقائياً (مربوطة شرطياً في build.gradle.kts).
4. في Firebase Console → Project settings → Service accounts: أنشئ مفتاح حساب خدمة بدور
   **Firebase Cloud Messaging API Admin** (هذا هو الملف الذي أرسلته: `YOUR-PROJECT-firebase-adminsdk-fbsvc-…json`)
   وضعه **على الخادم فقط** (خارج المستودعات) ثم اربطه:

```bash
# على الخادم — لا تدخل هذه القيم في أي مستودع:
export FCM_PROJECT_ID=YOUR-PROJECT
export FCM_SERVICE_EMAIL=firebase-adminsdk@YOUR-PROJECT.iam.gserviceaccount.com
export FCM_PRIVATE_KEY="$(node -e "console.log(JSON.parse(require('fs').readFileSync('/secure/YOUR-SERVICE-ACCOUNT-FILE.json')).private_key)")"
```
(الملف نفسه لا يُرفع إلى Git ولا يدخل أي ZIP — `env.example` يشرح المتغيرات، والمفتاح يُقرأ من مسار آمن على الخادم.)

## 2) APNs (iOS)
أضف تطبيق iOS بحزمة AYZR User في Firebase (يولد App ID) ثم:
- Apple Developer: مفتاح APNs Auth Key (p8) → Key ID + Team ID.
- اربطها بمتغيرات البيئة: `APNS_KEY_ID` / `APNS_TEAM_ID` / `APNS_KEY_P8` / `APNS_BUNDLE` / `APNS_ENV`.
- قالب: `ios/apns-env.example.txt`.

## 3) Web Push (نسخة الويب)
مشروع AYZR User Web غير مرفق في هذه الحزمة (انظر PROJECT_INVENTORY). عند توفره:
- VAPID keys: `web-push generate-vapid-keys` (Node CLI) → متغيرات البيئة.
- Service Worker + `pushSubscription` → نقطة `/api/v1/devices` بنفس العقد (platform=web).
- قالب: `web/webpush-setup.example.md`.

## 4) ما هو جاهز فعلاً في هذا الإصدار
- محوّل FCM HTTP v1 + محوّل APNs HTTP/2 في `backend/AYZR_CENTRAL_BACKEND/src/modules/notifications/providers/` — يعملان فور توفير المتغيرات أعلاه.
- قبل التوفير: تسليم الإشعارات موثق بأمانة بحالة `no_provider_configured` (لا ادعاء وصول).

# DEPLOYMENT_GUIDE_AR.md — التشغيل
## Backend المركزي
```
cd backend/AYZR_CENTRAL_BACKEND
npm install (لا اعتماديات خارجية — اختياري)
SEED_ON_BOOT=true node src/server.js   # 8950
cp env.example .env واضبط: TRANSLATE_API_BASE/KEY/MODEL أو ثبّت z-ai على الخادم
```
## لوحة Command Center (متصل حياً)
```
cd applications/AYZR_COMMAND_CENTER/server
npm run seed; node server.js            # 8911
# في config.local.json: AYZR_CENTRAL_API_URL=http://127.0.0.1:8950 + CENTRAL_API_EMAIL/PASSWORD/MFA_CODE
```
اللغة: كل مسار /api/translation/* يعمل فعلياً عبر الجلسة الحية؛ بلا ربط → 503 صادق مع سبب.
## التطبيقات
```
flutter pub get; flutter analyze; flutter test
flutter build apk --release   # يتطلب Android SDK
```
## Firebase
google-services.json as-provided لحزمة com.ayzr.ayzr_user_app + مفتاح حساب الخدمة من بيئة الخادم (08).

# 15 — دليل البناء والتشغيل — BUILD_AND_RUN_GUIDE_AR.md

## المتطلبات

- Backend/Command Center: Node.js ≥ 18 (لا اعتماديات خارجية — لا npm install).
- Flutter ≥ 3.24 (Dart 3.14) للتطبيقات الثلاثة — **لم يتوفر Flutter SDK في بيئة التأسيس، فالبناء النهائي للتطبيقات يُنفَّذ على جهاز المالك** (الخطوات أدناه قياسية ومكتوبة بعناية على أساس pubspec الثابت).
- Android Studio/SDK لبناء APK · Xcode لـiOS.

## 1) Backend المركزي (أول شيء)

```bash
cd backend/AYZR_CENTRAL_BACKEND
npm run seed     # مرة واحدة — يطبع أسرار TOTP للحسابات المرجعية
npm start        # http://127.0.0.1:8950 (WS: ws://…:8950/ws)
npm test         # 39 اختباراً + وحدة/تكامل
node --test tests/end_to_end/ecosystem_scenarios.test.js   # السيناريوهات السبعة
node tests/load/notification_throughput.load.js            # اختبار الحمل
```
حسابات مرجعية: المالك `owner@ayzr.com / Ayzr@Owner#2026` · دعم `manager@ayzr.com / Ayzr@2026` · محلل `khaled.analyst@ayzr.com / Analyst@2026` · متداول `ahmad_trader / Trader@2026`. أسرار TOTP تُطبع عند البذر.

## 2) AYZR User Mobile

```bash
cd applications/AYZR_USER_MOBILE
flutter pub get
flutter run --dart-define=API_BASE_URL=http://<خادمك>:8950 --dart-define=SOCKET_URL=ws://<خادمك>:8950
# بناء: flutter build apk --release --dart-define=… (أو appbundle)
```
- **FCM**: ضع `android/app/google-services.json` الخاص بـ`com.ayzr.ayzr_user_app` (خطوات 08) — بدونها يبني ويعمل كاملاً (Push unavailable فقط).
- إشعارات واجهة الويب (مركز الإشعارات كشاشة Flutter كاملة) غير مبنية — الصندوق متاح عبر `/api/v1/notifications` وشاشة الإذن مدمجة (08).

## 3) AYZR Analyst

```bash
cd applications/AYZR_ANALYST && flutter pub get
flutter run --dart-define=API_BASE_URL=http://<خادمك>:8950 --dart-define=SOCKET_URL=ws://<خادمك>:8950
```
دخول: أي حساب بدور analyst (المرجعي أعلاه).

## 4) AYZR Support

```bash
cd applications/AYZR_SUPPORT && flutter pub get
flutter run --dart-define=API_BASE_URL=http://<خادمك>:8950
```
دخول: `manager@ayzr.com` + كلمة المرور + **رمز TOTP** من تطبيق مصادقة (السر من البذر).

## 5) Command Center

الوضع المستقل (كما هي):
```bash
cd applications/AYZR_COMMAND_CENTER/server && npm start   # ثم افتح ../web
```
الوضع المركزي (الموصى به): عقد `/api/*` مُنفَّذ حرفياً في الـBackend المركزي — وجّه `/api` في الوكيل العكسي إلى `backend/AYZR_CENTRAL_BACKEND` وقدّم `web/` ثابتاً على نفس النطاق.

## 6) بيئة الخادم

انسخ `backend/AYZR_CENTRAL_BACKEND/env.example` → `.env` (أو docker-compose في `infrastructure/docker`) واملأ: أسرار التوكنات، مفاتيح FCM/APNs (08)، CORS_ORIGINS. **لا تضع أسرار في المستودعات.**

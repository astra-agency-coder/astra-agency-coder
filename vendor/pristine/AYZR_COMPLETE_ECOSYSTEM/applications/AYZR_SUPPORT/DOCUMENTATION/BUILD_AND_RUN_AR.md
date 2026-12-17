# البناء والتشغيل — AYZR Support

## المتطلبات

- Flutter SDK (اختُبر على 3.50.3 stable) + Android SDK للبناء لأندرويد.
- للبناء على iOS: macOS مع Xcode (بيئة التطوير الحالية Linux — لم يُبنى iOS هنا، والكود جاهز بلا مكتبات تمنعه).
- Node.js (أي إصدار حديث) لتشغيل الخادم المرجعي المحلي.

## 1) المعاينة الكاملة محلياً (خادم مرجعي)

```bash
node reference_server/server.js      # http://127.0.0.1:8901
```

ثم في طرفية ثانية:

```bash
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8901 \
            --dart-define=SOCKET_URL=http://127.0.0.1:8901 \
            --dart-define=AYZR_FLAVOR=local-reference
```

- حسابات المعاينة (خادم التطوير فقط): `agent@ayzr.com` / `operator@ayzr.com` / `manager@ayzr.com` — كلمة المرور `Ayzr@2026` — رمز MFA `246810`.
- في flavor الـ`local-reference` تظهر داخل شاشة الدخول شرائح «دخول تجريبي» وزر «دخول فوري للمشغّل»، وروابط `?demo=1&tab=N` للقفز المباشر — كلها تنفذ الدخول **الحقيقي** عبر الخادم المرجعي، ولا تظهر إطلاقاً في flavor الإنتاج.
- نسخة ويب جاهزة معاينة: `build/web` — تخدم بأي خادم ثابت بعد البناء بأعلام dart-define المناسبة.

## 2) بناء الإنتاج (Android)

```bash
flutter build apk --release \
  --dart-define=API_BASE_URL=https://api.ayzr.example.com \
  --dart-define=SOCKET_URL=https://api.ayzr.example.com \
  --dart-define=AYZR_FLAVOR=production
# أو: flutter build appbundle --release ... (للمتجر)
```

- Application ID: `com.ayzr.support` (مستقل عن بقية تطبيقات المنظومة).
- أيقونة مستقلة مضمنة في mipmap لكل الكثافات.

## 3) بناء iOS (على جهاز macOS)

```bash
flutter build ios --release \
  --dart-define=API_BASE_URL=https://api.ayzr.example.com \
  --dart-define=SOCKET_URL=https://api.ayzr.example.com \
  --dart-define=AYZR_FLAVOR=production
# ثم من Xcode: ios/Runner.xcworkspace → التوقيع → الأرشفة
# Bundle ID: com.ayzr.support
```

## 4) نسخة الويب (لوحة داخلية اختيارية)

```bash
flutter build web --release --dart-define=... # نفس الأعلام
```

ملاحظة: إن ظهرت صفحة فارغة على بعض بيئات الاستضافة المحلية، افتح بمنفذ/origin جديد (خدمة التطبيق بلا كاش قديم) — سلوك الخدمة الثابتة لا يتعلق بكود التطبيق.

## 5) الفحوص

```bash
flutter analyze      # صفر أخطاء
flutter test         # 13/13 ناجحة
```

## إعدادات البيئة

كل القيم عبر `--dart-define` — انظر `.env.example`:

| المتغير | الافتراضي | الدور |
|---|---|---|
| `API_BASE_URL` | `https://api.ayzr.example.com` | خادم الـAPI (سطح `/staff/*`) |
| `SOCKET_URL` | `https://api.ayzr.example.com` | Socket.IO للتحديثات الحية |
| `AYZR_FLAVOR` | `production` | `production` / `staging` / `local-reference` |
| `STAFF_IDLE_TIMEOUT_MIN` | `30` | مهلة الخمول قبل انتهاء الجلسة (تطابق سياسة الخادم) |

**لا أسرار ولا مفاتيح داخل الكود أو المستودع.**

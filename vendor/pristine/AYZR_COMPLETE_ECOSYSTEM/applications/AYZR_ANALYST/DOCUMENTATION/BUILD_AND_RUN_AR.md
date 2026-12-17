# البناء والتشغيل — AYZR Analyst

كل الخطوات نُفذت فعلياً في بيئة التطوير (Flutter 3.50.3) ما لم يُذكر خلاف ذلك.

## 1. المتطلبات

```bash
flutter doctor   # flutter + dart إلزاميان
# Android toolchain لبناء APK/AAB، Xcode لبناء iOS، Chrome للويب
```

## 2. التثبيت

```bash
cd ayzr_analyst_app
flutter pub get
```

الاعتماديات: `provider`, `dio`, `socket_io_client`, `intl`,
`shared_preferences`, `flutter_localizations` (+ `flutter_launcher_icons`
للتطوير). ملف `pubspec.lock` مضمّن — لا تشغّل `flutter pub upgrade`.

## 3. إعداد الاتصال

```bash
export API=https://API-SERVER-HOST   # عنوان الخادم الحقيقي
```

## 4. التشغيل محلياً (منفّذ فعلياً ✅)

```bash
flutter run -d chrome --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
```

بدون خادم حقيقي: Splash → Login بشكل سليم، وأي نداء يعرض حالات
الخطأ/Offline بالتصميم المعتمد. لوحة أدوات المحلل وحارس الحالات مغطاة
باختبارات widget/unit لا تحتاج خادماً.

## 5. فحوصات الجودة (منفّذة فعلياً ✅)

```bash
flutter analyze   # ✅ 0 errors / 0 warnings
flutter test      # ✅ 38/38 passed
```

## 6. بناء الويب (منفّذ فعلياً ✅ + تحقق بصري)

```bash
flutter build web --release --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
# الناتج build/web — شُغّل عبر http.server وتحقق من: Splash، Login،
# مساحة العمل A01 (الشريط العلوي، بطاقة القناة، لافتة Offline، حالة الخطأ،
# Composer معطلاً بدون جمهور)
```

ملاحظة Flutter Web: عند نشر تحديث جديد، أفرغ كاش الـService Worker لدى
المتصفحات القديمة (زيادة رقم النسخة في الرابط تكفي للاختبار).

## 7. بناء Android (لم يُنفَّذ — لا SDK في بيئة التطوير)

```bash
flutter build appbundle --release \
  --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
# build/app/outputs/bundle/release/app-release.aab

flutter build apk --release \
  --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
# build/app/outputs/flutter-apk/app-release.apk
```

- Application ID مستقل: `com.ayzr.analyst` (ضُبط فعلياً في build.gradle.kts).
- اسم العرض: **AYZR Analyst** (ضُبط في AndroidManifest).
- أيقونة Android وُلّدت فعلياً من `assets/brand/AYZR_App_Icon_1024.png`.
- التوقيع: أضف `android/key.properties` وخارج نطاق هذا التسليم عمداً.

## 8. بناء iOS (يتطلب macOS + Xcode)

```bash
flutter build ipa --release --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
```

أيقونة iOS وُلّدت فعلياً (`remove_alpha_ios: true` مستوفٍ لمتطلبات App Store).

## 9. أخطاء شائعة وحلولها

| المشكلة | الحل |
|---|---|
| استيرادات مفقودة بعد نقل المجلد | `flutter clean && flutter pub get` |
| نسخة قديمة على الويب بعد تحديث | أفرغ Service Worker/Caches أو غيّر رابط النشر |
| Socket لا يتصل | تحقق من `SOCKET_URL` وCORS على الويب |
| 401 متكرر | سجّل خروج ثم دخول لتجديد التوكن |

## 10. إعدادات Production

- مرّر قيم الخادم في كل أوامر البناء (CI يفعل المثل).
- شغّل release دائماً.
- اجعل `flutter analyze && flutter test` بوابة قبول في CI.

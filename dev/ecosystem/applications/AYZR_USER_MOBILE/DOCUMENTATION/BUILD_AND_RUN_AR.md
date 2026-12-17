# البناء والتشغيل — AYZR User

تم تنفيذ كل الخطوات أدناه فعلياً في بيئة التطوير (Flutter 3.50.3) ما لم
يُذكر خلاف ذلك صراحة.

---

## 1. تثبيت المتطلبات

```bash
# Flutter SDK (stable 3.50.3 — الإصدار المستخدم في التطوير)
# من https://docs.flutter.dev/get-started/install
flutter doctor
```

يجب أن تُظهر `flutter doctor` المسارات الخضراء للأدوات التي ستستخدمها:
- `flutter` و`dart` — إلزامي.
- Android toolchain — لبناء APK/AAB.
- Xcode — لبناء iOS (على macOS فقط).
- Chrome — للتشغيل على الويب.

## 2. تثبيت الاعتماديات

```bash
cd ayzr_user_app
flutter pub get
```

الاعتماديات (من `pubspec.yaml`): `provider`, `dio`, `socket_io_client`,
`intl`, `shared_preferences`, `cached_network_image`, `flutter_localizations`.
ملف `pubspec.lock` مضمّن في التسليم — استخدمه كما هو لضمان نفس الإصدارات.

## 3. إعداد البيئة (اتصال الخادم)

كل القيم تُمرر عند البناء/التشغيل عبر `--dart-define` (لا يوجد ملف `.env`
يُقرأ وقت التشغيل — انظر `.env.example` للمرجع):

```bash
export API=https://API-SERVER-HOST   # ← ضع عنوان الخادم الحقيقي

flutter run -d chrome \
  --dart-define=API_BASE_URL=$API \
  --dart-define=SOCKET_URL=$API
```

## 4. تشغيل التطبيق محلياً

```bash
# الويب (أسرع معاينة) — منفّذ فعلياً في بيئة التطوير:
flutter run -d chrome --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API

# جهاز/محاكي Android:
flutter devices
flutter run -d <device-id> --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
```

بدون خادم حقيقي: ستشاهد Splash ثم شاشة Login، وأي نداء سيعرض
حالات الخطأ/Offline بالتصميم المعتمد (سلوك مقصود للمعاينة).

## 5. فحوصات الجودة قبل البناء (منفّذة فعلياً)

```bash
flutter analyze     # ✅ 0 errors / 0 warnings
flutter test        # ✅ 37/37 passed
```

## 6. بناء نسخة Android

> لم يُنفَّذ في بيئة التطوير لعدم توفر Android SDK — الخطوات قياسية ومجربة
> المسار عبر flutter toolchain.

```bash
# AAB للنشر على Google Play:
flutter build appbundle \
  --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API \
  --release
# الناتج: build/app/outputs/bundle/release/app-release.aab

# APK للتثبيت المباشر:
flutter build apk --release \
  --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
# الناتج: build/app/outputs/flutter-apk/app-release.apk
```

متطلبات التوقيع (خارج نطاق هذا التسليم عمداً — لا شهادات في المشروع):
`android/key.properties` + إعداد `build.gradle` الخاص بالتوقيع.

## 7. بناء نسخة iOS

يتطلب macOS + Xcode (غير متاح في بيئة التطوير):

```bash
flutter build ipa --release \
  --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
```

أيقونة iOS وُلّدت فعلياً من `assets/brand/AYZR_App_Icon_1024.png` عبر
`flutter_launcher_icons` (`remove_alpha_ios: true` مستوفٍ لمتطلبات App Store).

## 8. بناء نسخة Web (منفّذ فعلياً ✅)

```bash
flutter build web --release --dart-define=API_BASE_URL=$API --dart-define=SOCKET_URL=$API
# الناتج: build/web  (تم تشغيله والتحقق من الشاشات بصرياً)
```

ملاحظة: نسخة الويب للمعاينة والاختبار؛ التطبيق مصمم أساساً كتطبيق موبايل.

## 9. أخطاء شائعة وحلولها

| المشكلة | السبب/الحل |
|---|---|
| `Target of URI doesn't exist` بعد نقل مجلد | شغّل `flutter clean && flutter pub get` |
| تغيّرت إصدارات الحزم سلوكياً | لا تشغّل `flutter pub upgrade` — `pubspec.lock` مضمّن |
| Socket لا يتصل | تحقق من `SOCKET_URL` ومن أن الخادم يسمح بعنوان origin (ويب) |
| 401 متكرر بعد نشر خادم جديد | التوكن المحلي قديم: سجّل خروجاً أو امسح بيانات التطبيق |
| خطأ Xcode signing | افتح `ios/Runner.xcworkspace` واختر Team قبل `build ipa` |

## 10. إعدادات Production

- مرّر قيم الخادم الحقيقي في كل أوامر البناء أعلاه (CI يفعل نفس الشيء).
- الصور البعيدة تُجلب عبر `CachedNetworkImage` مع إبطال آمن عند فشل الرابط.
- شغّل نسخة release (ليست debug) للمستخدمين — أداء الويب/الجوال يختلف جوهرياً.
- راقب `flutter analyze` و`flutter test` في CI قبل قبول أي تعديل.

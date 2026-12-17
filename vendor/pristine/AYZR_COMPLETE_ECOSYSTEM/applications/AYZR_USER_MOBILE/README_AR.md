# AYZR User — تطبيق المتداول (التنفيذ الكامل)

هذا هو **تطبيق AYZR User (المتداول)** منفّذاً بالكامل بصفته تطبيق Flutter حقيقي،
مطابقاً للتصميم المرئي المعتمد من المالك (مجموعة الصور `AYZR_COMPLETE_VISUAL_DESIGN`
175 صورة)، مع نظام ثيمات Dark/Light كامل، ودعم عربي/إنجليزي RTL/LTR، وطبقة
تكامل جاهزة مع الـBackend الحالي.

> **نطاق العمل:** تطبيق المستخدم فقط. لا يوجد أي كود أو شاشة أو صلاحية تخص
> تطبيق المحلل (Analyst) داخل هذا المشروع — عند دخول حساب محلل يظهر شاشة
> Wrong-App ويُطلب تسجيل الخروج فقط.

---

## المتطلبات

| الأداة | الإصدار المستخدم في التطوير |
|---|---|
| Flutter SDK | 3.50.3 (stable) — Dart 3.14.3 |
| Android Studio / Android SDK | مطلوب لبناء APK (لم يكن متاحاً في بيئة التطوير) |
| Xcode + macOS | مطلوب لبناء iOS |
| متصفح (Chrome) | مطلوب للتشغيل والبناء على الويب |

## التشغيل السريع

```bash
flutter pub get

# تشغيل على Chrome للمعاينة السريعة:
flutter run -d chrome \
  --dart-define=API_BASE_URL=https://API-SERVER-HOST \
  --dart-define=SOCKET_URL=https://API-SERVER-HOST

# تشغيل على جهاز/محاكي Android:
flutter run -d android --dart-define=API_BASE_URL=...
```

ضع قيم الاتصال الحقيقية بدلاً من `API-SERVER-HOST`. القالب الكامل في
`.env.example`، والشرح المفصل في `DOCUMENTATION/BUILD_AND_RUN_AR.md`.

## حالة الجودة (مُتحقق منها فعلياً في بيئة التطوير)

| الفحص | النتيجة |
|---|---|
| `flutter analyze` | ✅ صفر أخطاء، صفر تحذيرات (45 معلومة إرشادية فقط) |
| `flutter test` | ✅ 37/37 اختبار ناجح (حالات البطاقات التسع × الثيمين، الحاسبة، الترجمة، الثيمات) |
| `flutter build web --release` | ✅ نجح وتم تشغيل النسخة المبنية والتحقق منها بصرياً |
| `flutter build apk` | ⛔ غير منفّذ — لا يوجد Android SDK في بيئة التطوير (خطوات البناء موثقة) |

## بنية المشروع

```
lib/
├── main.dart              # نقطة الدخول (اتجاه الشاشة + تشغيل التطبيق)
├── app.dart               # Composition Root: الـDI + MaterialApp + الثيمات + المسارات
├── core/
│   ├── config/            # AppConfig (dart-define) + Endpoints + SocketEvents
│   ├── theme/             # Design Tokens + Dark/Light ThemeData + ThemeController
│   ├── l10n/              # نصوص AR/EN مركزية + LocalizationController
│   ├── network/           # ApiClient (Dio) + SocketService (إعادة اتصال آمنة)
│   ├── state/             # Phase enum المشترك
│   ├── utils/             # Formatters (أسعار LTR) + Validators + LotCalculator
│   └── widgets/           # AppHeader + CurvedBottomNav + الحالات + الأزرار + الشيتات
├── data/
│   ├── models/            # UserModel + RecommendationModel + نماذج مشتركة
│   └── repositories/      # Auth/Home/Recommendations/Community/Profile/Settings/Support/VipChat
└── features/
    ├── auth/              # Splash / Login / Register / WrongApp
    ├── shell/             # MainShell (4 تبويبات + شريط التنقل العائم)
    ├── home/              # U01 الرئيسية (نبض الجلسة، الأخبار، البانرات، أرقام المنصة)
    ├── signals/           # U03–U14 (التغذية + البطاقات التسع + التفاصيل + الحاسبة)
    ├── community/         # U15 المجتمع + ProfileController (أداء الحساب)
    ├── profile/           # U16/U17 حسابي (FREE/PLUS/PRO/VIP)
    ├── settings/          # U18 الإعدادات (تنبيهات + ثيم + لغة)
    ├── support/           # U19–U21 التذاكر + محادثة الدعم
    └── vip_chat/          # U22/U23 محادثة المحلل VIP
```

## الوثائق

كل شيء داخل مجلد `DOCUMENTATION/`:

| الملف | المحتوى |
|---|---|
| `INTEGRATION_GUIDE_AR.md` | دليل الربط الشامل (معمارية، طبقات، خدمات، ثيم، ترجمة، Socket…) |
| `BUILD_AND_RUN_AR.md` | التثبيت والتشغيل وبناء Android/iOS/Web وإعدادات Production |
| `API_MAPPING_AR.md` | جدول شاشة→خدمة→endpoint + الحقول المتوقعة وحالات الاستجابة |
| `CHANGELOG_AR.md` | ما تغيّر وما بقي كما هو |
| `KNOWN_ISSUES_AR.md` | النقاط المفتوحة وسببها وطريقة استكمالها |

## أصول الهوية

أيقونة التطبيق والشعار المستخدمة هي ملفات الهوية **المعتمدة** (`assets/brand/`)،
وتم توليد أيقونات Android/iOS/Web منها فعلياً. الخط المعتمد هو
`IBM Plex Sans Arabic` (أوزان 400–700) تحت اسم العائلة `AYZR Sans` وهو يشمل
اللاتيني أيضاً بثبات بصري موحد.

## ملاحظة أمان

لا توجد أي مفاتيح أو أسرار داخل الكود. كل قيم الاتصال تأتي من `--dart-define`
(انظر `.env.example`). لم تُضمَّن شهادات توقيع أو بيانات حسابات.

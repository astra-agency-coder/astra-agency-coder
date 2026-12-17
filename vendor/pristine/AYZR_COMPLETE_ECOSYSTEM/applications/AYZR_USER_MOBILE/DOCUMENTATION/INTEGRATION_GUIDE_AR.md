# دليل الربط والتوثيق الشامل — AYZR User

هذا المستند هو المرجع التفصيلي لمعمارية التطبيق وكل طبقاته وخدماته وطريقة عمل
كل نظام داخلي فيه، وطريقة ربطه بالـBackend الحالي.

---

## 1. معمارية التطبيق

المعمارية **طبقية عملية** (Pragmatic Layered) بعناصر Clean Architecture الأساسية
دون طبقات زائدة:

```
UI (Screens/Widgets)  ←  Controllers (ChangeNotifier)  ←  Repositories  ←  ApiClient/SocketService  ←  Backend
        ↑                        ↑                          ↑
   Design Tokens           Models (typed)            AppFailure (أخطاء موحدة)
```

- **UI لا يعرف شيئاً عن HTTP/Socket**: يقرأ نماذج مكتوبة ويستدعي دوال Controllers.
- **Controllers** تملك حالة الشاشة (`Phase.loading/ready/error`) وتطبق التحديثات
  المتفائلة (Optimistic) ثم تؤكدها من الخادم أو تتراجع عند الفشل.
- **Repositories** هي نقطة الوصول الوحيدة للشبكة؛ تُرجع Models أو ترمي `AppFailure`.
- **ApiClient/SocketService** يوفران الشبكة والاتصال اللحظي مع معالجة توكن موحدة.

## 2. تنظيم المجلدات والملفات

انظر الشجرة في `README_AR.md`. القاعدة: كل feature يحتوي شاشاته وwidget خاصة
وcontroller خاصة؛ كل ما هو مشترك في `core/`؛ كل ما هو بيانات في `data/`.

## 3. وظيفة كل طبقة

| الطبقة | المسار | الوظيفة |
|---|---|---|
| Design Tokens | `core/theme/design_tokens.dart` | الألوان/المسافات/الزوايا/المدد/التدرجات المعتمدة |
| ThemeData | `core/theme/app_theme.dart` | بناء ثيم Dark وLight كاملين من التوكنات |
| ThemeController | `core/theme/theme_controller.dart` | حفظ واستعادة وتبديل الثيم |
| النصوص | `core/l10n/app_strings.dart` | كل نصوص الواجهة (enum + خريطة AR + EN) |
| LocalizationController | `core/l10n/localization_controller.dart` | اللغة الحالية + RTL/LTR + الحفظ |
| ApiClient | `core/network/api_client.dart` | Dio + Bearer Token + تحويل الأخطاء إلى `AppFailure` |
| SocketService | `core/network/socket_service.dart` | Socket.IO + إعادة اتصال + اشتراكات بدون تكرار |
| Repositories | `data/repositories/repositories.dart` | كل نداءات REST (مجمّعة في ملف واحد منظم) |
| Models | `data/models/` | نماذج مكتوبة متسامحة مع الحقول الناقصة |
| Controllers | `features/*/[feature]_controller.dart` | حالة الشاشات + الربط مع Socket |
| الشاشات | `features/*/` | بناء الواجهات من التوكنات حصراً |

## 4. وظيفة جميع Services

كل "خدمة" هي Repository في `data/repositories/repositories.dart`:

| Repository | الدوال | الاستخدام |
|---|---|---|
| `AuthRepository` | `login / register / restoreSession / logout` | الجلسة والدخول وWrong-App |
| `HomeRepository` | `banners / session / upcomingNews / stats` | شاشة الرئيسية U01 |
| `RecommendationsRepository` | `list / details / toggleLike / toggleRegister` | التوصيات والتفاعل |
| `CommunityRepository` | `mySummary / topTraders` | المجتمع U15 (قراءة فقط) |
| `ProfileRepository` | `performance` | سجل الأداء U16/U17 |
| `SettingsRepository` | `load / save` | مفاتيح التنبيهات U18 |
| `SupportRepository` | `tickets / create / messages / sendMessage` | الدعم U19–U21 |
| `VipChatRepository` | `messages / send` | محادثة المحلل U22/U23 |
| `SessionStore` | `load / save / updateUser / clear` | تخزين التوكن والمستخدم محلياً |

## 5. وظيفة جميع Repositories — تفاوت الحقول

كل `fromJson` متسامح: يقبل أسماء حقول بديلة شائعة (`id/_id`, `status/state`,
`tp1/target1`, `entry/entry_price`...) حتى يتوافق مع تسميات الـBackend الحالي
دون تغيير عقوده. جدول الحقول الدقيق في `API_MAPPING_AR.md`.

## 6. وظيفة Models

- `UserModel`: الحساب + `tier` (FREE/PLUS/PRO/VIP) + `role` (user/analyst) + تجديد.
- `RecommendationModel`: الكائن المركزي — اتجاه، حالة من 9 حالات، أسعار، عدادات،
  timeline، flags تفاعل، `isLocked` للتوصيات القديمة. يعرف كيف يحسب
  `targetsHit` و`isActive` ليعاد بناء البطاقة منها وحدها.
- `TimelineEvent / ChatMessageModel / TicketModel / BannerModel / NewsModel /
  MarketSessionModel / PlatformStatsModel / CommunityTrader / PerformanceStats`.

## 7. إدارة الحالة

- **Provider + ChangeNotifier** (خفيفة، بدون codegen) مع DI مركزي في
  `app.dart` (`AyzrAppScope` يبني الكائنات مرة واحدة ويمررها عبر `MultiProvider`).
- كل شاشة تستمع لمتحكمها بـ`context.watch` وتقرأ الدوال بـ`context.read`.
- `Phase` الموحد (`core/state/phase.dart`) يوحّد سلوك Loading/Ready/Error.

## 8. نظام التنقل

- `MainShell` (features/shell) يعرض 4 تبويبات في `IndexedStack` — حالة
  التبويبات والتمرير تبقى محفوظة عند التنقل بينها.
- شاشات التفاصيل (تفاصيل التوصية، الإعدادات، الدعم، محادثة المحلل) تُفتح على
  جذر الـNavigator فتغطي الشريط السفلي طبيعياً، وترجع بزر الرجوع المعتمد.
- المسارات في `app.dart`: `/ , /login, /register, /wrong-app, /shell,
  /settings, /support, /vip-chat` + `/signal-detail` بمعامل id.

## 9. إدارة الثيم

- `ThemeController` (ChangeNotifier) يحمل `ThemeMode` ويحفظه في
  SharedPreferences (`ayzr.theme.mode`) ويستعيده عند الإقلاع.
- التبديل من الإعدادات **فوري** لكل الشاشات لأن كل الواجهات تقرأ من
  `Theme.of(context).extension<AyzrColors>()` — لا ألوان صلبة في الwidgets.

## 10. طريقة عمل Dark وLight Mode

- Dark = الهوية المعتمدة كما في الصور (Night 950→800، Electric Blue، Laser Cyan…).
- Light = نسخة نهارية مشتقة (Day 50/100، Surface White، أزرق `#1268E8`…)
  بنفس الهندسة والترتيب — تم التحقق من بناء كل بطاقات الحالات التسع على
  الثيمين باختبارات widget تلقائية.
- كل BottomSheet/Dialog/SnackBar مبنية من نفس التوكنات فتتبدل مع التطبيق كله.

## 11. نظام الترجمة وRTL/LTR

- النصوص في `app_strings.dart` فقط (enum `S` + خريطتا `_ar` و`_en`)؛
  اختبار `domain_test.dart` يضمن تطابق المفاتيح بين اللغتين.
- الاتجاه العام: `LocalizationController.textDirection` + المندوبون الرسميون
  (`GlobalMaterialLocalizations`).
- الأسعار/الأوقات/الرموز تُعرض داخل `Directionality(TextDirection.ltr)`
  أو `textDirection: TextDirection.ltr` حتى تبقى LTR داخل العربية
  (دالة `Formatters` كلها تبني أرقاماً لاتينية ثابتة).
- الأسهم الاتجاهية: أيقونات Material تتقلب تلقائياً مع `EdgeInsetsDirectional`
  المستخدمة في كل البطاقات (بداية القراءة = يمين في RTL).

## 12. طريقة ربط Backend

1. `ApiClient` يبني النداءات من `Endpoints` فقط (`core/config/app_config.dart`).
2. التوكن يُحقن تلقائياً كـ`Authorization: Bearer` بعد الدخول
   (`AuthController._wireToken`).
3. استعادة الجلسة عند الإقلاع: `GET me` → تحديث tier/role؛ عند فشل الشبكة تبقى
   الجلسة المخزنة وتظهر لافتة Offline.
4. 401/403 → `AuthFailure` → الشاشة تعرض الخطأ المناسب؛ Wrong-App عند
   `role == analyst`.

## 13. متغيرات البيئة المطلوبة

| المتغير | الوظيفة | افتراضي |
|---|---|---|
| `API_BASE_URL` | عنوان REST API | `https://api.ayzr.example.com` |
| `SOCKET_URL` | عنوان Socket.IO | نفس القيمة |
| `GOOGLE_AUTH_PATH` | مسار OAuth المملوك للخادم | `/auth/google` |
| `AYZR_FLAVOR` | وسم البيئة (للتذاكر) | `production` |

لا توجد أي مفاتيح سرية في الكود.

## 14. جميع API integrations المستخدمة فعلياً

انظر الجدول الكامل في `API_MAPPING_AR.md` — كل endpoint مستخدم في الكود
مُعلن في `Endpoints` حصراً. **تنبيه مهم:** كود المشروع الأصلي لم يكن ضمن
المدخلات، لذا مسارات النقاط في `Endpoints` هي نقاط ربط مُعلَّقة يجب
تأكيدها/تعديلها من ملف واحد فقط (شرح كامل في KNOWN_ISSUES).

## 15. طريقة معالجة الأخطاء

- كل فشل شبكة يتحول إلى أحد: `NetworkFailure / AuthFailure / ServerFailure /
  NotFoundFailure / UnknownFailure`.
- الشاشات تعرض `ErrorState` مع زر إعادة المحاولة، أو `SnackBar` خطأ، حسب السياق.
- الطلبات المتفائلة (Like/Register/إرسال رسالة) تتراجع أو تعلّم الرسالة
  `failed` مع زر Retry.

## 16. طريقة عمل Socket.IO

- `SocketService` اتصال واحد (`websocket`) مع إعادة اتصال تدريجية
  (1.5s→10s) وبلا نسخ أحداث مكررة بعد إعادة الاتصال (المعالجات تُسجَّل
  مرة واحدة؛ الغرفة تُعاد بالانضمام `join`).
- الأحداث معلنة في `SocketEvents` وتستهلك في:
  `HomeController` (الجلسة/الخبر/الأرقام)، `SignalsController`
  (`recommendation:update` يستبدل النموذج فتتبدل البطاقة لحالتها الجديدة)،
  `SupportController` و`VipChatController` (رسائل لحظية).
- حالة الاتصال معروضة كلافتة Offline أعلى الشل.

## 17. طريقة عمل بطاقات التوصيات وتحديث حالاتها

1. قائمة التوصيات تُجلب ثم يُستمع لـ`recommendation:new` و`recommendation:update`.
2. عند وصول تحديث، يُستبدل النموذج في القائمة (مع حفظ flags التفاعل المحلية).
3. `RecommendationCard` Stateless يعيد رسم نفسه من النموذج: لون الشريط العلوي،
   شارة الحالة، عقد TP، الأعمدة، شريط التأمين، الرسالة النهائية — كلها
   مشتقة من `status`. الانتقال `AnimatedContainer` بمدة 320ms.
4. المحاكاة الوحيدة موجودة في الاختبارات (بيانات عرض) — لا Mock في التطبيق.

## 18. طريقة قراءة مستويات الاشتراك

- `tier` من `me`/`profile` يُحوَّل عبر `tierFromServer` (يقبل `VIP_GOLD` وغيرها).
- الشارة في الهيدر وبطاقة الملف تتغير حسب المستوى؛ **Plus** له مظهر معتمد لكنه
  لا يُمنح إلا إذا أرجعه الخادم فعلاً (لا صلاحيات مخترعة).
- أزرار VIP-only: «تواصل مع المحلل» يظهر فقط عندما `tier == VIP`.

## 19. طريقة إضافة شاشة جديدة مستقبلاً

1. أنشئ مجلد `features/<name>/` وشاشة + controller.
2. أضف المسار في `app.dart`.
3. أضف النصوص في `app_strings.dart` (AR+EN) — وإلا سيلتقطها اختبار الترجمة.
4. استخدم `context.colors` والـwidgets المشتركة؛ ممنوع ألوان صلبة.

## 20. طريقة إضافة مكون جديد

ضع المكون المشترك في `core/widgets/` إن كان عاماً، واضمن أنه لا يقبل `Color`
خارجياً إلا من التوكنات. أضف اختبار widget بسيط في `test/`.

## 21. طريقة تغيير الألوان والخطوط مركزياً

- الألوان: عدّل قيم `AyzrColors.dark()` أو `.light()` في `design_tokens.dart`
  فقط — ستنعكس على التطبيق كله فوراً.
- الخط: اسم العائلة `AYZR Sans` موحد في `AppTheme.fontFamily`؛ الأوزان من
  ملفات `assets/fonts/` (IBM Plex Sans Arabic).

## 22. طريقة بناء نسخة جديدة من التطبيق

انظر `BUILD_AND_RUN_AR.md` — الملخص:

```bash
flutter pub get
flutter analyze && flutter test
flutter build appbundle --dart-define=API_BASE_URL=... --dart-define=SOCKET_URL=...
```

# دليل الربط والتوثيق الشامل — AYZR Analyst

## 1. معمارية التطبيق

معمارية طبقية عملية مطابقة لروح Clean Architecture دون طبقات زائدة:

```
Screens/Widgets ← Controllers (ChangeNotifier) ← Repositories ← ApiClient/SocketService ← Backend
      ↑                    ↑                        ↑
 Design Tokens      Models (typed)          AppFailure موحدة
```

- الشاشات لا تعرف شيئاً عن HTTP/Socket؛ تقرأ Models وتستدعي Controllers.
- `SignalToolsController` يطبق أفعال الأدوات بمصدر واحد، ويحدّث القناة عبر
  `ChannelController.applySignalUpdate` — لا تكرار لمنطق التحديث بين الشاشات.
- الخادم هو المرجع النهائي: كل استجابة نجاح تستبدل النموذج المحلي كاملاً.

## 2. تنظيم المجلدات

```
lib/
├── main.dart            # نقطة التشغيل المستقلة
├── app.dart             # DI + MaterialApp + الثيمات + المسارات
├── core/
│   ├── config/          # AppConfig + Endpoints + SocketEvents (نقاط الربط الوحيدة)
│   ├── theme/           # توكنات الهوية المعتمدة + Dark/Light + ThemeController
│   ├── l10n/            # نصوص AR/EN المحلل + LocalizationController
│   ├── network/         # ApiClient (Dio + Bearer + AppFailure) + SocketService
│   ├── state/           # Phase الموحد
│   ├── utils/           # Formatters (LTR للأرقام) + Validators
│   └── widgets/         # حالات/أزرار/شيتات/سنكبار مشتركة المحلل
├── data/
│   ├── models/          # models.dart + signal_guard.dart (آلة الحالة والمدقق)
│   └── repositories/    # AnalystAuth / Channel / Inbox / SignalTools + SessionStore
└── features/
    ├── controllers.dart # AnalystAuth / Channel / Inbox / SignalTools
    ├── auth/            # Splash / Login / Wrong-App
    ├── shell/           # مساحة العمل A01 (+ Composer)
    ├── channel/         # بطاقة توصية المحلل + فقاعة الرسائل
    ├── create/          # A02 إنشاء توصية + A03 اختيار الجمهور
    ├── inbox/           # A04 الصندوق + A05 المحادثة
    └── tools/           # A06 التفاصيل والأدوات + A07–A10 الحوارات
```

## 3. وظيفة الطبقات

| الطبقة | المسؤولية |
|---|---|
| Design Tokens | كل الألوان/الزوايا/المسافات/المدد — لا ألوان صلبة في الwidgets |
| ThemeData | بناء Dark (الهوية المعتمدة) وLight (نهاري مشتق) من التوكنات |
| ThemeController | حفظ/استعادة/تبديل فوري |
| app_strings + LocalizationController | كل النصوص (enum S + AR/EN) + RTL/LTR + الحفظ |
| ApiClient | Dio: مهل، Bearer من الجلسة، تحويل كل خطأ إلى AppFailure |
| SocketService | اتصال واحد + إعادة اتصال تدريجية + معالجات بلا تكرار + لافتة Offline |
| Repositories | كل نداءات REST (الجدول في API_MAPPING_AR.md) |
| SignalActionGuard | الأفعال المسموحة/المنطقية لكل حالة — مصدر واحد تستخدمه الأدوات |
| SignalValidator | قواعد A02: ترتيب الأسعار حسب BUY/SELL قبل السماح بالنشر |

## 4. وظيفة جميع Services/Repositories

| Repository | الدوال | تخدم |
|---|---|---|
| `AnalystAuthRepository` | login / restoreSession / logout | الدخول والجلسة وWrong-App |
| `ChannelRepository` | feed / publishMessage / currentAudience / saveAudience / publishRecommendation | A01 + A03 + A02 |
| `InboxRepository` | conversations / messages / send | A04 + A05 |
| `SignalToolsRepository` | hitTarget / secure / editTargets / hitStopLoss / closeManual / boost | A06–A10 |
| `AnalystSessionStore` | load / save / updateUser / clear | تخزين التوكن والمحلل محلياً |

## 5. Models

- `AnalystUserModel`: الحساب + role + channel_name/subtitle + **canBoostCounters**
  (بوابة أداة A10 — يقررها الخادم، التطبيق يخفي فقط).
- `AnalystRecommendation`: التوصية الكاملة + audiences + lastHitPips + حالة.
- `ChannelItem`: عنصر بث (رسالة أو توصية) — يبني البث A01 بنفس ترتيب الخادم.
- `ConversationModel` / `ChatMessageModel`: صندوق VIP والمحادثات (حالات الإرسال).
- `AudienceSegment`: free / pro / vipGold — لا مستويات مخترعة.

## 6. إدارة الحالة وDI

Provider + ChangeNotifier. الكائنات تُبنى مرة واحدة في `AyzrAnalystScope`
(app.dart) وتُوزع عبر MultiProvider. ملاحظة: `SocketService` معروض للقراءة
فقط (`context.read`) ولذلك ضُبط `Provider.debugCheckInvalidValueType = null`
في main.dart (موثق في تعليقات الكود).

## 7. نظام التنقل

لا تبويبات سفلية إطلاقاً. مسارات: `/`(Splash) → `/login` → `/workspace` ←
`/inbox` ← `/vip-chat` (بمعامل محادثة) ← `/signal-detail` (بمعامل id) +
`/wrong-app`. زر المزيد يفتح شيت الحساب وتسجيل الخروج (بتأكيد).

## 8. إدارة الثيم وDark/Light

نفس نظام الهوية المعتمدة: Dark = الأزرق النيون المعتمد، Light = نهاري مشتق
بنفس الهندسة. التبديل من الإعدادات فوري ومحفوظ (SharedPreferences)، وكل
Dialog/Sheet/بطاقة تتبع الثيم لأنها مبنية من التوكنات فقط.

## 9. الترجمة وRTL/LTR

- كل النصوص في `app_strings.dart` (اختبار parity يمنع تسريب مفاتيح).
- العربية RTL افتراضياً؛ English LTR. الأسعار/الأوقات/الرموز دائماً LTR عبر
  `Directionality(ltr)` و`Formatters`.

## 10. الربط بالBackend

1. كل المسارات في `Endpoints` وكل الأحداث في `SocketEvents` — ملف واحد
   (`core/config/app_config.dart`).
2. التوكن يُحقن تلقائياً في كل نداء.
3. استعادة الجلسة عند الإقلاع متسامحة: أي فشل شبكة يبقي الجلسة المخزنة (ومهلة
   قصوى 10 ثوانٍ كي لا يعلق الـSplash).
4. اتصال Socket يبدأ من مساحة العمل فقط (بعد نجاح التوجيه) — فشل النقل يظهر
   كلافتة Offline ولا يعطل التطبيق أبداً.

## 11. المتغيرات المطلوبة

`API_BASE_URL`, `SOCKET_URL`, `AYZR_FLAVOR` — عبر `--dart-define` (`.env.example`).

## 12. معالجة الأخطاء

AppFailure موحدة (Network/Auth/Server/NotFound/Unknown). الأدوات: مؤثر تحميل
على الشريحة نفسها، منع تكرار الضغط، SnackBar نجاح/فشل، وتحديث مركزي للحالة.
الرسائل: إرسال متفائل sending→sent/failed مع زر Retry.

## 13. Socket.IO

أحداث معلنة: `channel:update`, `recommendation:update`, `vip:message` (S→C)
و`join` (C→S بعد كل اتصال). إعادة الاتصال تدريجية (1.5s→10s) بلا تكرار
معالجات. لا تُحقن ترويسات مصادقة في الويب (قيود WebSocket) — المصادقة عبر
الانضمام/الخادم (نقطة تأكيد مع الخادم).

## 14. دورة حياة الاتصالات ومنع التسرب

- كل Controller يفك اشتراكات Socket في `dispose()` (معالجات مسماة).
- Controllers التزم بعلم `disposed` قبل notify.
- `SocketService` يلغي المؤقتات ويغلق الاتصال في dispose.
- الاتصال يبدأ فقط من مساحة العمل بعد التوجيه — لا انتظار شلال على الـSplash.

## 15. الكفاءة والأداء

- قوائم ListView.builder/SliverList (بناء كسول).
- لا إعادة بناء شاملة عند كل حدث: التحديثات تستبدل عنصراً واحداً بالفهرس.
- `cached_network_image` غير مستخدم هنا (لا صور بعيدة في واجهات المحلل).
- عمليات الأدوات محمية من التكرار (busy flags لكل فعل).

## 16. إضافة شاشة/مكون جديد

1) مجلد features/<name> + شاشة + controller؛ 2) مسار في app.dart؛ 3) نصوص
AR/EN في app_strings.dart؛ 4) التوكنات حصراً؛ 5) اختبار widget إذا لزم.

## 17. تغيير الألوان/الخطوط مركزياً

`design_tokens.dart` (ألوان الوضعين) و`AppTheme.fontFamily` (`AYZR Sans` =
IBM Plex Sans Arabic 400–700).

## 18. بناء نسخة جديدة

انظر BUILD_AND_RUN_AR.md — analyze/test قبل كل بناء.

# 02 — جرد المشاريع والملفات — PROJECT_INVENTORY_AR.md

فحص فعلي لكل مرفق (لا حكم من الأسماء). الحالة: ✓ مكتمل · ◐ جزئي · ✗ غير مرفق.

## المرفقات الأصلية (كما وردت)

| الملف المرفق | الهوية بعد الفحص | الحالة |
|---|---|---|
| `AYZR_USER_COMPLETE_SOURCE_CODE (2).zip` | تطبيق **AYZR User Mobile** — `name: ayzr_user_app` v1.0.0+1، Flutter/Dart 3.14، حزمة Android `com.ayzr.ayzr_user_app`، 244 ملفاً، iOS+Android+DOCUMENTATION | ✓ مطابق لـ`ayzr_v4_src` المرفق مجلداً (نفس pubspec والوصف) |
| `ayzr_v4_src/` (مجلد مرفق) | **نفس تطبيق User** بنسخة عمل حية — اعتُمد كمصدر User Mobile في الحزمة (يضم .env.example وpubspec.lock) | ✓ |
| `AYZR_ANALYST_COMPLETE_SOURCE_CODE.zip` | **AYZR Analyst** — `name: ayzr_analyst_app`، Flutter، 228 ملفاً بـiOS | ✓ |
| `AYZR-Analyst-Source-4.0.1.zip` | نفس تطبيق المحلل (AYZR_Analyst_New 4.0.1) — نسخة موازية؛ الاختلافات شكلية. اعتُمد الأول كمصدر الحزمة | ✓ |
| `AYZR_SUPPORT_COMPLETE_SOURCE_CODE (2).zip` | **AYZR Support** — `name: ayzr_support_app`، Flutter، 114 ملفاً + test/ | ✓ |
| `[ملف مفاتيح سابق — أُزيل من الحزم وفق سياسة الأسرار]on` | حساب خدمة Firebase (FCM) — **أُرسل نصياً في المحادثة فقط؛ لا يُخزن في أي ملف ولا يدخل الحزمة** (يُربط على الخادم عبر البيئة — انظر notification_system/provider_configuration_templates) | ◐ إعداد خارجي |
| `google-services.json` (نص) | إعداد Firebase Android لمشروع `YOUR-PROJECT` — **حزمة `io.goldintelligence.gold_intelligence_mobile` لا تطابق حزمة تطبيق المستخدم** → مُدرج كقالب `as-provided` مع خطوات التصحيح | ◐ يحتاج تصحيح حزمة |
| أصول سابقة في مساحة العمل | `ayzr_command_center` (لوحة المالك الكاملة: server + web + tests) · `ayzr_support_app` (نسخة دعم تجريبية بخادم مرجعي — فُوقها البدل بالـBackend المركزي) · `ayzr_central_backend` | ✓ مُضمّنة |

## ما تم فحصه وجدته **غير مرفق** (موثق بصراحة — لا بديل مُختلق)

| المشروع | الحالة | الأثر |
|---|---|---|
| **AYZR User Web** | ✗ لا مصدر | نقطة `/api/v1/*` وWeb Push موثقة في 05/08 جاهزة عند وصول المصدر |
| **AYZR FX Official Website** | ✗ لا مصدر | موقع تسويقي — لا بديل مُختلق؛ بنية `websites/` جاهزة |

## جرد User Mobile (المصدر المعتمد)

- الشاشات: Splash/登录/WrongApp/Register/Shell(5-تبويب)/Home/Signals/SignalDetail/Community/VIP Chat/Support/Profile/Settings/Paywall.
- الحالة: Dark/Light · ar/en RTL/LTR · Paywall ثلاثي (Free/Pro/VIP) · Watermark · سلم التوصيات الكامل.
- الشبكة: `Endpoints` كتالوج واحد (`core/config/app_config.dart`) — كل العقود موثقة وفق 05.
- **أضيف في هذه النسخة**: `lib/core/notifications/push_service.dart` + `features/notifications/notification_journey_sheet.dart` + رقع pubspec/main/app/Manifest/Gradle (FCM — انظر 08).

## جرد Analyst

- الشاشات: Auth/Workspace/Channel/Create Sheets/Inbox VIP/Signal Detail/Settings.
- حدود المواصفة: قناة ≤4000 حرف، ملاحظة ≤2000.
- العقود: `/analyst/*` كما في 05 — متوافقة مع Backend حرفياً.

## جرد Support

- الشاشات: Login(MFA خطوتين)/Dashboard/Users/Subscription Ops/Financial/Tickets/Templates/Audit/Reports/Notifications.
- العقود: `/staff/*` كما في 05.

## جرد Command Center

- `server/` (Node صفر اعتماديات: routes/lib/seed) + `web/` (SPA) + `tests/` (24 اختباراً تاريخياً) + `DOCUMENTATION/`.
- **التشغيل المركزي**: عقد `/api/*` مُنفَّذ حرفياً في الـBackend المركزي — فعّل الربط بإحالة `/api` إلى `backend/AYZR_CENTRAL_BACKEND` (أو شغّل اللوحة مستقلة كما هي).

## ملاحظات فحص ظهرت

- User/Analyst/Support: لا Firebase في pubspec الأصلي → رُبط FCM في User (08)؛ Analyst/Support لا يحتاجان Push مستخدماً الآن (صندوق داخلي).
- تداخل ملفات صور/أصول بين النسخ المرفقة — اعتُمدت أصول المصدر المعتمد لكل تطبيق.

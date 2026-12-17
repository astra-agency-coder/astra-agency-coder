# البنية الهندسية — AYZR Support

## الفلسفة

تطبيق أداة عمل يومية: الأولوية للوضوح والسرعة والوصول السريع للمعلومة، بفخامة بصرية كحلية/نيون معتمدة من هوية AYZR دون أن تقلل من سرعة العمل. لا قواعد عمل داخل Widgets، والصلاحيات ليست مجرد إخفاء واجهة — الخادم هو نقطة الفرض، والواجهة تحترم ما صدر عنه.

## الطبقات

```
lib/
├── main.dart                    # الربح (Providers) + bootstrap المعاينة المرجعية
├── app.dart                     # SupportApp + SessionController (MFA/خمول/401)
├── core/
│   ├── config/app_config.dart   # AppConfig (dart-define) + كاتالوج Endpoints + SocketEvents
│   ├── theme/                   # AyzrColors/AyzrSpacing/Radii/Type + AppTheme + ThemeController
│   ├── l10n/                    # app_strings (ar كامل + en للتوسع) + LocalizationController (RTL)
│   ├── network/                 # ApiClient (Bearer + Idempotency-Key + أخطاء موحدة) + SupportSocket
│   ├── permissions/             # StaffRole/Permission/EmployeeAccount/EmployeeScope/PermissionGuard
│   ├── storage/                 # StaffSessionStore (token+employee+lastActivity — لا أسرار)
│   └── utils/                   # Fmt (مال/تواريخ/timeAgoAr/txShort) + V (تحقق)
├── data/
│   ├── models/staff_models.dart # كل نماذج الدعم — تحليل دفاعي (unknown → safe default)
│   └── repositories/support_repository.dart  # كل عمليات الخادم (auth/dash/users/subs/financial/tickets/notes/audit/reports) + SubscriptionRecord
└── features/
    ├── common/staff_widgets.dart # StatTile/SectionCard/StatusChip/LtrText/StaffHeader/confirmAction…
    ├── auth/login_screen.dart    # دخول + MFA + شرائح المعاينة المرجعية
    ├── shell/support_shell.dart  # 5 تبويبات: الرئيسية/الدعم/المستخدمون/الاشتراكات/المزيد
    ├── dashboard/                # إحصائيات + نشاط
    ├── tickets/                  # القائمة + المحادثة + الأدوات + القوالب + الملاحظات
    ├── users/                    # البحث + التفاصيل
    ├── subscriptions/            # التفعيل/الإيقاف + السجل
    ├── financial/                # السجلات المالية + التفاصيل
    ├── notifications/            # مركز الإشعارات
    ├── audit/                    # سجل العمليات
    ├── reports/                  # التقارير + التصدير
    └── more/                     # hub «المزيد» + الإعدادات
```

## تدفق البيانات

1. الشاشة تستدعي `SupportRepository` (عبر Provider) — لا منطق شبكة في Widgets.
2. المستودع يقرأ المسار من **كاتالوج واحد** `Endpoints` ويحلل الرد بنماذج دفاعية.
3. العمليات الحساسة تمر بـ`postIdempotent` (رأس `Idempotency-Key`) فتأمن إعادة المحاولة.
4. أي 401 من الخادم يقطع الجلسة فوراً (`registerUnauthorizedHandler`).
5. الصلاحيات تصدر من `/staff/auth/me` داخل `EmployeeAccount`؛ الواجهة تستخدم `PermissionGuard` للعرض فقط.

## إدارة الحالة

- `SessionController` (Provider ChangeNotifier): حالة الجلسة، MFA، مؤقت الخمول (`AppConfig.idleTimeoutMinutes`، يُحدَّث بكل لمسة عبر Listener في MaterialApp.builder)، والخروج.
- `ThemeController`: dark/light مع حفظ الاختيار (SharedPreferences) وتطبيق فوري.
- `LocalizationController`: العربية RTL افتراضياً، الإنجليزية جاهزة للتوسع (`S` enum + قاموسان)، والقيم المالية/المعرفات تُعرض عبر `LtrText`.
- شاشات العمل تعتمد controllers محلية داخل ملف الشاشة تحمل الجلب/الصفحات/الإرسال — بلا مكتبات حالة إضافية، بما يناسب أداة تشغيل يومية.

## الخادم المرجعي

`reference_server/server.js` (Node، بلا تبعيات) ينفذ عقد الـAPI نفسه: مصادقة + MFA، مصفوفة صلاحيات مطابقة للتوثيق، Idempotency، تدقيق server-side (append-only من منظور الواجهة)، رفض `paid` بمعاملة غير مُتحقَّقة، ورفض manual/comp للمدير فقط. يستخدم للمعاينة والاختبار المحلي فقط — مصدر الحقيقة الإنتاجي هو خادم AYZR.

## القرارات المعمارية الحاسمة

- **لا يُنشأ نظام مدفوعات جديد** — السجلات المالية للقراءة فقط.
- **لا تُعدل اشتراكات حالية بمنطق مكرر** — التفعيل/الإيقاف عمليات خادم.
- **لا حذف لأي سجل مالي/اشتراكي** — لا مسارات تعديل أو حذف في العقد أصلاً.
- **Super Admin يبقى خارج تطبيق الدعم** — غير ممثَّل كدور هنا.
- الملاحظات الداخلية تُخزن على الخادم بعلامة internal ولا تُسلَّم للمستخدم (عقد الخادم).

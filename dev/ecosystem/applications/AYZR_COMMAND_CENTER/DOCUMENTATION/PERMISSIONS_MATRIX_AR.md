# مصفوفة الأدوار والصلاحيات — PERMISSIONS_MATRIX_AR.md

## المبادئ

1. الصلاحيات على مستوى **الوحدة.الإجراء** (users.suspend وليس «users»).
2. التنفيذ على الخادم: كل مسار يفرض صلاحيته — إخفاء الأزرار ليس حماية.
3. **قاعدة «لا تمنح ما لا تملكه»**: الفاعل لا يستطيع منح صلاحية لا يمتلكها (إلا المالك) — مفروضة في `staff.js` و`roles` على الخادم.
4. المالك خارج المصفوفة: يتجاوز فحوص الصلاحيات لكنه لا يتجاوز CSRF ولا إعادة التحقق ولا التدقيق، وحسابه غير قابل للحذف/التعطيل/تغيير الدور.

## الأدوار الافتراضية

| الدور | الوصف | أبرز الصلاحيات |
|---|---|---|
| **owner** | المالك ROOT | الكل (يُمثَّل بـ`*`) — MFA إلزامي غير قابل للتعطيل |
| **super_admin** | مساعد المالك | كل شيء عدا: security.policies، ops.maintenance، roles.manage |
| **finance_manager** | مدير مالي | مالية كاملة (view/verify/export/ledger)، اشتراكات (تفعيل/suspend/manual)، تقارير، تدقيق — **بلا** إدارة المزودين والفريق |
| **support_manager** | مدير دعم | تذاكر كاملة، users.read/suspend، تقارير، قوالب إشعارات، تدقيق |
| **support_agent** | موظف دعم | تذاكر (view/reply/assign/status/notes)، users.read، subscriptions.view — الحد الأدنى فقط |
| **subscription_manager** | مدير اشتراكات | users.read، اشتراكات (view/activate_pro/suspend)، financial.view، تقارير |
| **analyst_manager** | مدير محللين | analysts.read/write، recommendations.read/write، users.read |
| **content_manager** | مدير محتوى | content.read/write، قوالب الإشعارات، apps.read |
| **technical_operator** | مشغل تقني | mcp (read/limits)، market (read/ops)، apps (read/flags)، ops (read/backups)، security.read، settings.read |
| **auditor** | مراجع (قراءة فقط) | قراءة كل الوحدات + audit.view/export — **صفر صلاحيات كتابة** |

## المصفوفة التفصيلية (✓ مسموح — ✗ مرفوض 403)

| الوحدة / الإجراء | owner | super_admin | finance | support_mgr | agent | subs_mgr | analyst_mgr | content | techops | auditor |
|---|---|---|---|---|---|---|---|---|---|---|
| users.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ |
| users.write | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| users.suspend | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| users.sessions | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| subscriptions.activate_pro | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ |
| subscriptions.activate_vip | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| subscriptions.manual | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| subscriptions.suspend | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ |
| subscriptions.pricing | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| financial.view | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✓ |
| financial.verify | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| financial.export | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| financial.providers | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| ledger.view | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |
| tickets.* (كل إجراءات الدعم) | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | قراءة فقط |
| reports.view / export | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | قراءة |
| analysts.write | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| recommendations.write | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| mcp.tokens / clients | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| mcp.limits | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ |
| market.ops | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ |
| notifications.send | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| content.write | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ |
| apps.write / flags | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ |
| staff.write / sessions | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| roles.manage | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| security.read | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ |
| security.policies (سحب جلسة) | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| audit.view / export | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ | ✓ |
| settings.write | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| ops.maintenance | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| ops.backups | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ |
| search.global | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✗ |

## طبقات الحماية فوق الصلاحية (للجميع بلا استثناء — حتى المالك)

| العملية | متطلبات إضافية |
|---|---|
| أي عملية حساسة (سعر خطة، تفعيل يدوي، حالة اشتراك، تأكيد/رفض معاملة، قيد تصحيح، تعليق/استعادة مستخدم، إنشاء/تعديل موظف، سحب جلسة، تدوير MFA، توكنات MCP، إرسال جماعي، قيد تصحيح، نسخة احتياطية، وضع صيانة، Flags، إصدار، تصدير التدقيق) | جلسة مرتفعة (كلمة مرور + TOTP خلال 5 دقائق) + سبب ≥ 10 أحرف |
| أي طلب مغيّر | توكن CSRF + فحص Origin |
| الإعدادات المحمية (`security.mfa_required_owner`, `subscriptions.tiers`) | مرفوضة 403 للجميع |
| حساب المالك | مرفوض 403 `owner_account_immutable` للجميع |
| إشعار جماعي > 200 مستلم | المالك فقط |

## تخصيص الأدوار

- إنشاء دور جديد / تعديل صلاحيات دور من شاشة «الأدوار والصلاحيات» — التعديل يتطلب إعادة تحقق ويوثق قبل/بعد، والسحب **فوري** (الفحص لحظي في كل طلب).
- حساب الموظف يدعم `extraPermissions` و`revokedPermissions` فوق أدواره (ضبط أدق بلا دور جديد).
- لا يمكن إنشاء دور باسم/معرف `owner` ولا منحه لأحد (400 `owner_role_not_assignable`).

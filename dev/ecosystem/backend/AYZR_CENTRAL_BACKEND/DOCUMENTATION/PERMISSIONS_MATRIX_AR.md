# مصفوفة الصلاحيات — PERMISSIONS_MATRIX_AR.md

الأدوار المركزية: `trader` · `analyst` · `staff` (بمستويات manager/operator/agent/auditor) · `owner`. **التنفيذ على الخادم في كل بوابة** — واجهة أي تطبيق ليست حماية.

## بوابة المستخدم (AYZR User)

| الإجراء | trader | analyst | staff | owner |
|---|---|---|---|---|
| تسجيل/دخول AYZR Account | ✓ (حسابه) | — | — | — |
| قراءة التوصيات | حسب tier (free/pro/vip) | — | — | ✓ |
| like/register/تذاكر/VIP chat | ✓ | — | — | ✓ |
| نشر توصية / قناة / VIP إدارة | ✗ 403 | ✓ | ✗ | ✓ |
| صندوق إشعاراته/أجهزته | ✓ (حسابه حصراً) | ✓ | ✓ | ✓ |

## بوابة المحلل

| الإجراء | analyst | trader | owner |
|---|---|---|---|
| `/analyst/channel/message` (≤4000) | ✓ | ✗ 401/403 | ✓ |
| نشر توصية وأدوات التحديث (tp/secure/sl/close/boost) | ✓ | ✗ | ✓ |
| `/analyst/vip/conversations` | ✓ (محادثاته) | ✗ | ✓ |

## بوابة الدعم (المستويات)

| الإجراء | agent | operator | manager | owner |
|---|---|---|---|---|
| dashboard/tickets (عرض/رد/تعيين/حالة/ملاحظات) | ✓ | ✓ | ✓ | ✓ |
| users (قراءة) | ✓ | ✓ | ✓ | ✓ |
| subscriptions.activate_pro/vip + suspend | ✗ | ✓ | ✓ | ✓ |
| financial (عرض/تحقق/ملخص) | ✗ | ✓ | ✓ | ✓ |
| users.suspend | ✗ | ✗ | ✓ | ✓ |
| audit.view / reports | ✗ | ✗ | ✓ | ✓ |
| **تعديل السجلات المالية الأصلية** | ✗ | ✗ | ✗ | ✗ (لا مسار أصلاً) |

## بوابة الإدارة (Command Center)

| الوحدة | owner | manager | operator | agent | auditor |
|---|---|---|---|---|---|
| overview/dashboard/search | ✓ | ✓ | ✓ | ✓ | ✓ |
| users.read / write / suspend / sessions | ✓✓✓✓ | ✓✓✓✓ | ✓✓✓✗ | ✓✗✗✗ | قراءة فقط |
| plans.pricing (حساسة) | ✓ | ✓ | ✗ | ✗ | ✗ |
| subscriptions (تفعيل/حالات) | ✓ | ✓ | ✓ (بلا vip/manual) | ✗ | قراءة |
| financial.view/verify/export | ✓✓✓ | ✓✓✓ | ✓✓✓ | ✗ | قراءة |
| financial.providers | ✓ | ✓ | ✗ | ✗ | ✗ |
| ads/disclaimer/channels إدارة | ✓ | ✓ | ✗ | ✗ | ✗ |
| mcp.tokens/clients/limits | ✓ | ✓ | ✗ | ✗ | ✗ |
| market.ops | ✓ | ✓ | ✗ | ✗ | ✗ |
| content.write / apps.write / flags | ✓ | ✓ | ✗ | ✗ | ✗ |
| staff.write / roles.manage / security.policies | ✓ | ✗ (roles+policies مستثناة) | ✗ | ✗ | ✗ |
| audit.view / export | ✓ | ✓ | ✗ | ✗ | ✓✓ |
| settings.write / ops.maintenance | ✓ | ✓ | ✗ | ✗ | ✗ |
| ops.backups | ✓ | ✓ | ✗ | ✗ | ✗ |

## طبقات فوق الصلاحية (للجميع)

- جلسة كوكي HttpOnly/SameSite + CSRF + Origin (بوابة الإدارة)، Bearer + جلسة غير ملغاة (البوابات الأخرى).
- العمليات الحساسة: إعادة تحقق (كلمة مرور + TOTP) + سبب ≥10 أحرف.
- حساب المالك: لا حذف ولا تعطيل ولا دور owner لغيره (مُختبر) — جلسة المالك لا تُسحب إلا من المالك.
- «لا تمنح ما لا تملكه» في إنشاء الموظفين والأدوار (مُختبر: super_admin لا يستطيع منح security.policies).
- الإعدادات المحمية (MFA المالك، مستويات الاشتراك الثلاثة) لا تُعدل عبر الواجهة.

# 03 — معمارية النظام والتكامل — SYSTEM_ARCHITECTURE_AR.md

## الرسم المعماري

```
                ┌───────────────────────────────────────────────────────────┐
   AYZR User ──▶│ /auth /recovery /banners /recommendations /support/tickets │
   (Mobile/Web) │ /analyst/chat /api/v1/notifications /api/v1/devices        │
                │ /disclaimer /support/channels /ads /community /profile     │
   AYZR Analyst▶│ /analyst/channel* /audience /recommendations* /vip/*       │
                │                    ┌──────────────────────────────────┐   │
 AYZR Support ─▶│ /staff/*           │        AYZR CENTRAL BACKEND      │   │
                │ (MFA خطوتين)       │  هوية · اشتراكات · مالية · توصيات │   │
 Command Center▶│ /api/* (كوكي+CSRF) │  إشعارات · إعلانات · تدقيق · MCP │   │
                │                    └────────┬──────────────┬────────┘   │
                └─────────────────────────────┼──────────────┼────────────┘
                                              ▼              ▼
                                   Audit/Ledger Chains   FCM HTTP v1 / APNs HTTP/2
                                   (Append-Only سلسلتان hash)  → Device Tokens → Push
                                              ▼
                                    WebSocket Hub (RFC-6455): توصيات/رسائل/إشعارات حية
```

## الخدمات المشتركة ومصدر الحقيقة

| الخدمة | الوحدة | المستهلكون |
|---|---|---|
| الهوية المركزية (AYZR Account) | accounts + sessions + recovery | الأربعة — أدوار trader/analyst/staff/owner |
| الاشتراكات | subscriptions + plans | User (قراءة صلاحياته) · Support/CC (إدارة موثقة) |
| المالية | transactions + ledger chain | Support (تحقق) · CC (قيود/تقارير) |
| التوصيات | recommendations + timeline service | Analyst (نشر/تحديث) · User (تغذية) |
| الرسائل | tickets + vip conversations | User↔Support · User↔Analyst |
| الإشعارات | Outbox→Worker→FCM/APNs→Inbox | الجميع |
| الإعلانات | banners + adEvents | CC (إدارة) · User (عرض/قياس) |
| التدقيق | audit chain | CC/Support (قراءة) — كل عملية حساسة |

## تدفق البيانات بين الأنظمة (أمثلة مُختبرة E2E)

1. **تفعيل اشتراك**: Support/CC → تأكيد دفع → تفعيل → users.tier يتحدث → إشعار `subscription_activated` → WS `subscription:update` → تطبيق المستخدم يعكس الصلاحية فوراً (بلا إعادة تحميل).
2. **توصية**: Analyst publish → rec + event → إشعار الجمهور المستهدف → WS → تظهر لدى المستخدمين؛ TP1/TP2/TP3/secure/sl/close تحدّث الحالة والسلم والإشعارات.
3. **تذكرة**: User يفتح → إشعار الموظفين → رد → إشعار المستخدم + WS — سجل واحد للجميع.
4. **إعلان**: CC ينشئ/جدولة/استهداف → `GET /banners` يرشح حياً → impression/click → تحليلات CC.

## استقلالية المشاريع

كل تطبيق مجلد مستقل بمصادره وكود بنائه؛ لا يشير إلى مجلد آخر. الوحيد المشترك هو **نقطة نهاية الـBackend** (API_BASE_URL) و**وثائق العقود**. هذا يحقق: تعديل أي تطبيق لا يكسر غيره، وبناء/نشر منفصل لكل منها.

# AYZR — منصة توصيات الذهب الذكية (XAUUSD) | Full Production Codebase v3

منصة تداول متخصصة بالذهب بجودة إنتاجية: توصيات مهيكلة، بث المحلل المباشر، تقرير يومي PDF بعلامة مائية، حاسبة لوت، دفتر أداء شخصي، ومحرك نمو تدريجي — بالعربية (RTL افتراضي) والإنجليزية (LTR).

> **ابدأ من هنا:** [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md) — تشغيل كامل على VPS بأمر واحد خلال أقل من 10 دقائق.

## المكونات

| المجلد | التقنية | الوصف |
|---|---|---|
| [`mobile_app/`](mobile_app/) | Flutter 3 (Dart 3+) | تطبيق المستخدم — 10 شاشات معتمدة، RTL/LTR، FLAG_SECURE، FCM، Socket.IO، حاسبة اللوت، دفتر الأداء |
| [`backend/`](backend/) | NestJS 10 + Prisma + PostgreSQL 16 + Redis 7 + BullMQ | REST API + Socket.IO realtime + Smart Drip worker + مولّد PDF عربي بعلامة مائية |
| [`admin_dashboard/`](admin_dashboard/) | Next.js 14 + Tailwind | لوحة الإدارة والمحلل — أزرار الماكرو، محرك النمو، إدارة البانرات والتقارير والمستخدمين والدعم |
| [`infrastructure/`](infrastructure/) | Docker Compose + Nginx | تشغيل 24/7 مع SSL، ترويسات WebSocket، نسخ احتياطي يومي، سكربت deploy واحد |
| [`design_references/`](design_references/) | — | التصاميم البصرية المعتمدة الخمسة كما وردت في الحزمة الأصلية |
| [`docs/`](docs/) | — | توثيق الأفكار الذكية الست |

## التحقق من البناء (تم قبل التسليم)

- ✅ Backend: `tsc` نظيف + `nest build` + **6/6 اختبارات وحدة** للمعادلات المالية (pips/lot/watermark) + توليد PDF حقيقي مُختبر (تشكيل عربي + bidi).
- ✅ Admin: `next build` ناجح (10 صفحات + 20 مكون).
- ✅ Flutter: كود كامل مكتوب بمعمارية Riverpod (لا Flutter SDK في بيئة التحقق — راجع `mobile_app/README.md` للأمر الجاهز للبناء).
- ⚠️ ملفات Firebase (`google-services.json` / `GoogleService-Info.plist`) وحساب Google OAuth **لا يمكن توليدها مكانك** — ضع ملفاتك (يوجد `.example` وخطوات في الدليل).

## الأفكار الذكية الست (منفذة بالكامل)

1. **دفتر أداء المتداول الشخصي** — كل «سجلت التوصية» تُربط بحساب المستخدم وتحتسب تلقائيًا صافي النقاط/النسبة/السلسلة عند تحقيق الأهداف أو التأمين أو SL.
2. **حاسبة اللوت والمخاطرة داخل التوصية** — Bottom Sheet معبأة بنقاط SL من البطاقة؛ رصيد + نسبة مخاطرة = حجم اللوت الفوري (نفس معادلة السيرفر).
3. **محرك النمو التدريجي الذكي** — تعزيز فوري أو منحنى طبيعي (BullMQ، كل 8–25 ثانية، ease-out) ببث حي للعدادات.
4. **أزرار المحلل الذكية 24/7** — TP1/TP2/TP3/تأمين/BE/SL/إغلاق: حالة البطاقة + الشريط الزمني + Socket + إشعارات بلغة كل مستخدم في <1 ثانية.
5. **نبض جلسات الذهب والأخبار** — جلسة نشطة (تداخل نيويورك = ذروة سيولة الذهب) + عدّاد تنازلي CPI/NFP/FOMC.
6. **العلامة المائية المضادة للتسريب** — hash شخصي على بطاقات VIP وفي PDF التقرير اليومي المولّد خصيصًا لكل مستخدم.

## الأمان والجودة

- JWT مع Refresh، تحقق Google ID Token عبر `google-auth-library`، أدوار SUPER_ADMIN/ANALYST/SUPPORT_AGENT/USER.
- بوابة اشتراكات لكل توصية (`min_tier`) وقاعدة «توصيات اليوم فقط» للمجاني (7 أيام لـ Pro).
- Rate-free queue للدعم بأولوية VIP Gold > Pro > Free مع ضوابط محتوى.
- Healthchecks + backups تلقائية + Nginx hardened headers + TypeScript strict في كل المكونات.

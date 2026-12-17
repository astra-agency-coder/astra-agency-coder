# FINAL_IMPLEMENTATION_PLAN_AR.md — خطة التنفيذ الشامل النهائي
الأساس: `AYZR_COMPLETE_ECOSYSTEM_CORRECTED.zip` (نسخة مرجعية غير معدلة: original_corrected.zip) — Backend 60/60، Flutter analyze 0/0/0.

## فحص القدرات الفعلي للبيئة (موثق بصدق)
| القدرة | الحالة | القرار الهندسي |
|---|---|---|
| بيانات الذهب الحقيقية | ✅ Yahoo Finance chart API (GC=F/XAUUSD=X) يعمل فعلياً | gold-data-integration يجلب أسعار/شموع حقيقية + حداثة/جودة |
| PostgreSQL محلي | ❌ لا صلاحية apt | adapter حقيقي عبر `pg` + migrations تُختبر بتنفيذ SQL فعلي عبر **pg-mem** (محاكي Postgres في الذاكرة) + Docker PostgreSQL 16 للإنتاج |
| Docker في بيئة البناء | ❌ غير متاح | ملفات compose/Dockerfile كاملة قابلة للتشغيل على VPS + فحص صياغة؛ التشغيل الفعلي على VPS موثق |
| z-ai CLI | ✅ متاح في بيئة البناء (probe فعلية) | AI Analysis يستخدمه عند توفره + واجهة openai-compatible بديلة + حالة صادقة |

## بنود التنفيذ (بترتيب التنفيذ)
1. **Guest Free Access** (قسم 6): `POST /auth/guest` (هوية + access/refresh + Free)، عزل، حد معدل، revocation، `POST /auth/link` (ترقية إلى حساب AYZR مع نقل البيانات المسموح بها Transactions+Idempotency)، Google Linking جاهز الاتصال يتطلب Credentials موثقة.
2. **Banner & Campaign Management** (قسم 7): نموذج موسع (CTA/جدولة/أولوية/مواضع/استهداف tier+platform+language/3 لغات)، تتبع `/banners/impression|click` + CTR، رفع صور بفحص MIME/حجم، CRUD إداري باللوحة، Analytics.
3. **Website CMS** (4.9+18): store.websiteCms (pages/articles/news/faq/pricing/links/SEO/changelog) بDraft/Publish + لغات، مسارات عامة للموقع + إدارية باللوحة. الأسعار من الإعدادات المركزية.
4. **Gold Data Integration + MCP** (16): service يجلب XAUUSD فعلي (spot+candles) مع freshness/quality/sync state؛ **MCP Server فعلي JSON-RPC 2.0** (initialize/tools/list/tools/call) بتوكنات وحدود معدل + اختبار عميل حقيقي.
5. **AI Market Analysis** (10): module يبني سياقاً من بيانات الذهب الحقيقية → LLM (z-ai/openai) → بنية تحليل كاملة (ملخص/اتجاه/أطر/دعم ومقاومة/زخم/تذبذب/سيناريوهات بشروط تفعيل وإبطال/مستويات/حداثة البيانات) → مراجعة المحلل (approve/reject/edit) → نشر للجمهور — لا تحول تلقائياً لتوصية. XAUUSD فقط.
6. **PostgreSQL/Redis for production** (13): storage adapter (JSON افتراضي / PG عند الضبط) + migrations 003 (guests/banners/cms/ai) + backup/restore (pg_dump + files) مختبرة عبر pg-mem.
7. **AYZR User Web** (5): SPA كاملة مكافئة للجوال (guest/home/signals/detail/community/profile/settings/support/VIP/auth) بنفس API/WS/الحسابات + PWA + 3 لغات + RTL/LTR + Dark/Light.
8. **Official Website** (4): موقع فاخر 22 صفحة، CMS-driven، SEO (sitemap/robots/OG/JSON-LD)، i18n 3، Hero بصري أصلي (canvas خفيف + fallback)، responsive، accessibility، reduced-motion.
9. **Command Center** (11): شاشات Guests/Linking/Banners/CMS/AI Analysis/Market Data متصلة حياً.
10. **Flutter** (8+9+guest): Mobile: دخول ضيف + شاشة ترقية/ربط؛ Analyst: شاشة AI Analysis؛ Support: يبقى كما هو (مكتمل) — analyze/test.
11. **Infra** (20+21): Dockerfile × خدمات، compose (profiles)، nginx قوالب نطاقات، سكربتات 11 + توليد أسرار، مراقبة/سجلات، backup/restore خارجي مختبر.
12. **اختبارات + E2E A–I الممكنة** (22+23) + تقارير خام في tests/reports.
13. **13 تقرير تسليم** + فحص أسرار آلي + **AYZR_COMPLETE_ECOSYSTEM_VPS_READY.zip** + فك نظيف + تشغيل Backend من النسخة المستخرجة + Health.

## قواعد مقيدة
لا إعادة بناء كود مستقر · النص الأصلي دائماً · لا أسرار بالحزمة · لا ادعاء اتصال دون فحص · حالة كل ميزة واحدة من: Implemented/Tested/Production Configured/Requires External Credentials/Not Available/Not Tested.

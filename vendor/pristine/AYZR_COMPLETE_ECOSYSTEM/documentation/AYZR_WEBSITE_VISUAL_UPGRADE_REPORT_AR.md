# AYZR_WEBSITE_VISUAL_UPGRADE_REPORT_AR.md — تقرير الجولة البصرية الشاملة

## 1) التحسينات البصرية المنفذة (Premium FinTech v2)
- نظام تصميم مطوّر داخل assets/site.css (قسم PREMIUM v2): تدرجات زرقاء/ذهبية مدروسة، حواف علوية مضيئة للبطاقات، رفع عند التحويم، لمعة زر ناعمة، خطوط خطوات زرقاء، بطاقة VIP بإطار ذهبي متدرج (border-box gradient)، عمق خلفيات Hero بطبقات radial — بلا مبالغة نيون.
- توافق reduced-motion في كل التأثيرات · الحركة على transform/opacity فقط.

## 2) صفحات الموقع المكتملة
66 صفحة ثابتة = 22 صفحة × 3 لغات (ar/ en/ tr/) — كل صفحة بمحتواها الفعلي (لا صفحات فارغة): الرئيسية، عن AYZR، المنصة، التحليل الذكي، المحلل البشري، الأسعار، الأكاديمية، رؤى الذهب، الأخبار، المقالات، الأمان، المساعدة، FAQ، تواصل، التحميل، AYZR Web، حالة النظام، سجل التغييرات، الخصوصية، الشروط، إفصاح المخاطر، الكوكيز.

## 3) لقطات التطبيق الحقيقية (Light Mode)
مصدرها تشغيل فعلي لتطبيق AYZR User Mobile (بناء ويب من نفس الكود، analyze 0 أخطاء، 43/43 اختبار) مقابل Backend تجريبي منفصل (SEED_ON_BOOT، مخزن /tmp — بلا بيانات إنتاج) — الدخول كضيف عبر زر التطبيق نفسه، والوضع النهاري بتفعيله من إعدادات التطبيق.
الشاشات الملتقطة (390×844، PNG + WebP):
- public/images/app-showcase/light/01-home.png|webp — الرئيسية (سوق/بنرات/AI)
- 02-signals — قائمة التوصيات (XAU/USD بأهدافها)
- 03-signal-detail — تفاصيل توصية (TP1-3، وقف، شريط زمني بحالات تأمين)
- 04-community — المجتمع
- 05-profile — الملف الشخصي (الخطة)
- 06-settings — الإعدادات (اللغة/المظهر)
- 07-ai-analysis — تحليل AYZR AI (منشور حقيقياً عبر دورة المحلل: طلب → توليد z-ai على بيانات ذهب حقيقية → اعتماد → نشر)
ملاحظات صادقة: لا شاشة صندوق إشعارات مستقلة في التطبيق (ورقة رحلة الأذونات فقط) فلم تُصنع لقطة لها · كل اللقطات Light فقط (لا خلط مع Dark) · بلا Tokens/كلمات مرور/بيانات حقيقية.

## 4) قسم Experience AYZR ثلاثي الأبعاد
- assets/showcase.css + showcase.js — CSS 3D Transforms + Sticky Scroll، بلا مكتبات خارجية.
- هاتف بإطار احترافي (Notch + انعكاس + ظل ناعم) بميلان perspective محسوب يتغير مع Scroll Progress: -24° → -10.6° → -24° (تموّج عمق خفيف + تنفس scale 0.96→1.03).
- 5 مشاهد ملزومة بالنصوص المطلوبة حرفياً (الرئيسية/التوصيات/التحليل الذكي/المجتمع والخطط/ابدأ مجاناً) — الشاشة تتغير بتقدم التمرير (floor(progress×5)) مع انتقالات opacity/transform ناعمة ومؤشر تقدم سفلي.
- Sticky/Pinned خلال مسار 520vh — لا Timer عشوائي (rAF + scroll passive فقط).

## 5) التوافق والأداء
- موبايل ≤760px: بديل كامل — هاتف ثابت بلا ميلان + كاروسيل لقطات scroll-snap + نص تحت كل مشهد — لا تغطية للمحتوى (متحقق: overflowX=false على 390px).
- prefers-reduced-motion: نسخة ثابتة (المشاهد متراصة بلا حركة، الهاتف مستقيم).
- Lazy loading للقطات (loading=lazy + decoding=async) + عرض/ارتفاع محددان (لا Layout Shift) + WebP مع fallback PNG عبر onerror.
- الأداء المقاس فعلياً: المسار الحرج للرئيسية (HTML+CSS+JS+5 لقطات WebP) = 135KB إجمالاً، زمن جلب كل الأصول محلياً 10ms — الحجم النصي: site.css ~9KB، site.js ~18KB، showcase.css/js ~5KB (بلا مكتبات).

## 6) اللغات الثلاث
- بنية /ar/ /en/ /tr/ لكل صفحة + جذر يصون اختيار الزائر (localStorage ayzr_lang، الافتراضي العربية، لا تغيير تلقائي لمن اختار).
- hreflang ×3 + x-default + canonical لكل لغة + og:locale لكل لغة + sitemap متعدد اللغات (xhtml:link) + Metadata مترجمة لكل لغة.
- RTL عربي كامل (dir + انعكاس التنقل والهاتف لا ينقلب خطأً — الميلان transform فقط)، LTR للإنجليزية/التركية — متحقق متصفحياً.
- النصوص المترجمة تشمل: Header/Nav/Hero/كل أقسام الرئيسية/Showcase/3D/الأسعار/الأكاديمية/الأخبار/الأمان/FAQ/تواصل/Footer/النماذج ورسائلها.

## 7) نتائج الاختبارات الفعلية (متصفح حقيقي headless)
Visual: الرئيسية ×3 لغات ✓ (عناوين/بطولات بالثلاث لغات) · القسم 3D: تدرج المشاهد 0→1→3→4 مع تغير الميلان المقاس (-24° → -14.28° → -12.04° → -24°) ✓ · لقطات واضحة Light ✓ · لا تداخل هاتف/نص ✓.
Functional: تبديل اللغة ينقل للـURL الصحيح ويحفظ الاختيار ✓ · روابط داخلية ar = NONE broken ✓ · الأسعار 3 خطط FREE/PRO/VIP GOLD ✓ · sitemap/robots/جذر 200 ✓ · تكامل CMS (showcase + scheduled publishing) 2/2 اختبارات آلية ✓ (نشر مجدول يظهر تلقائياً عند الموعد بلا cron + رفض صور غير آمنة).
Responsive: 390px (كاروسيل+بلا overflow) و1440px ✓ · Performance: 135KB مسار حرج، 10ms ✓ · reduced-motion: CSS مخصص + اختبار كود ✓ (محاكاة الوسائط غير متاحة بأداة الفحص — موثق).
الانحدار: Backend 73/73 ✓ · Flutter Mobile analyze 0 + 43/43 ✓ · Analyst 0 + 38/38 ✓ · Support 0 ✓.

## 8) تفاصيل CMS (قسم 7 من الأمر)
- Publish/Unpublish/تحديث مقالات وأخبار ×3 لغات (قائم) + **Scheduled Publishing جديد**: POST /api/cms/articles/:id/schedule وnews/:id/schedule — يُنشر تلقائياً عند حلول الموعد (فحص عند القراءة، بلا cron) + Preview = المسودة مرئية للإدارة فقط.
- **مشاهد Experience AYZR**: GET/PUT /api/cms/showcase — نصوص ×3 لغات + صورة لكل مشهد + الترتيب — تعديل من اللوحة (تبويب الضيوف والمحتوى وAI) يظهر فوراً بالموقع دون إعادة بناء (صور غير آمنة تُرفض).
- الملفات الثابتة والتصميم: تحديث برمجي معتاد (build.js).

## 9) الملفات المنشأة/المعدلة
websites/AYZR_FX_OFFICIAL_WEBSITE/: build.js (إعادة كتابة) · assets/site.css (+PREMIUM v2) · assets/showcase.css (جديد) · assets/showcase.js (جديد) · ar/ en/ tr/ (66 صفحة) · index.html (تحويل يصون الاختيار) · sitemap.xml (متعدد اللغات) · public/images/app-showcase/light/ (14 ملف 7PNG+7WebP).
applications/AYZR_USER_MOBILE/: push_service (فصل شرطي للويب دون تغيير أندرويد) · features/ai/ai_analysis_screen.dart (جديد) · strings ×3 · route + بطاقة رئيسية.
backend: extensions.js (showcase عام + ظهور مجدول تلقائي) · admin5.js (schedule + showcase CRUD) · tests/website_upgrade.test.js (جديد 2/2).
command-center: web/assets/js/views/growth.js (+جدولة +محرر المشاهد) · server/routes/translation.js (وكيل cms).

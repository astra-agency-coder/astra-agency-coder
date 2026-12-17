# CORRECTION_REPORT_AR.md — تقرير التصحيح الشامل
المرجع: أمر التصحيح + نتائجه (F1–F14 في CORRECTION_PLAN.md بالجذر). كل بند: قبل → الإصلاح → الاختبار.

| # | المشكلة | قبل | الإصلاح | الإثبات |
|---|---|---|---|---|
| F1 | builtin يسجل ترجمة جزئية completed | استبدال مصطلحات = completed | تصنيف صادق: partial دائماً + coverage موثق + لا يُعرض للمستخدم (الأصل العربي) | اختبار F1 أخضر |
| F2 | ترجمة فارغة تُسجل completed | لا تحقق | بوابة validateTranslation: فارغ/قصير قاتل → failed؛ لغة/أرقام/رموز → needs_review | F2 (إعادة إنتاج) أخضر |
| F3 | z-ai يُعتبر متاحاً دائماً (`\|\| true`) | شرط ثابت | probeAvailability فعلي (وجود الأمر + تشغيله، كاش 60ث) + snapshot حقيقي في اللوحة | F3 أخضر |
| F4 | auto بلا فحص توفر | ترتيب ثابت | فحص قبل المحاولة + attempts موثقة بسبوب الفشل | F4 أخضر |
| F5 | WS نص عربي خام للجميع | broadcast ثابت | broadcastLocalized لكل اتصال بلغة حسابه + إعادة بث عند جهوزية الترجمة + VIP للمستهدف حصراً | F5 (عميلان بنغمتين) أخضر |
| F6 | Timeline عربي فقط | LABEL ثابت | timelineLabelFor ثلاثي + label_localized/label_original/labels_i18n في recView وWS | F6 أخضر |
| F7 | تبويب التوطين في اللوحة 404 | لا مسارات | lib/central.js + routes/translation.js: وكيل حي إلى Backend المركزي (جلسة admin+MFA+CSRF+elevate) — 503 صادق عند عدم الضبط، بلا أي وهم | اختبار Backend فعلي أخضر |
| F8 | نواقص اللوحة | لا اختبار مزود/إلغاء/رفض | providers/:name/test + jobs/:id/cancel + reject/retranslate + partial/avgProcessingMs | F8 أخضر |
| F9 | التركية غائبة + isRtl يعطي tr → RTL | خياران فقط | قاموس تركي 166 مفتاح (باريتي كامل) + isRtl = ar حصراً + picker ثلاثي + حالة مزامنة ظاهرة | dart تحليل + اختبارات |
| F10 | اللغة محلية فقط | SharedPreferences | مصدر الحقيقة الخادم: login/profile يعيدان language، PUT /settings يحدّث، controller مزامنة تفاؤلية + pending/failed + retry، لغة الجهاز لا تتجاوز الاختيار | F10 أخضر |
| F11 | استيرادات مفقودة 26/16/22 | طبقة lib/data غائبة كلياً في 3 تطبيقات | بناء وفق الاختبارات المرجعية domain_test/staff_domain_test وUsage الفعلي: models+repositories+signal_guard+staff_models+support_repository | analyze: 0/0/0 errors، tests: 43+38 pass |
| F12 | غموض قاعدة البيانات | PostgreSQL مقابل JSON | DATABASE_ARCHITECTURE_AR.md: JSON = المخزن الفعلي، PostgreSQL مسار اعتماد آمن غير موصول | توثيق |
| F13 | لا تقارير محفوظة | — | tests/reports/ بسجلات خام | 9 ملفات |
| F14 | User Web/الموقع بلا مصدر | README فقط | PROJECT_INVENTORY: Missing Source Projects صراحة | توثيق |
| + | خطأ إضافي كُشف | ws غير معرف في user.js (VIP POST كان 500 دائماً) | إصلاح النطاق | الاختبارات |
| + | Socket.IO مقابل WS خام | أحداث الجوال لا تصل أصلاً | transport يعاد على RFC-6455 بنفس الواجهة | الاختبارات |
| + | vipMessage اسم حدث خاطئ في المحلل | 'vip:message' | 'chat:vip:message' (عقد الخادم) | E2E |
| + | خط IBM Plex غائب بأرشيف الدعم | build فشل | pubspec تعليق موثق + KNOWN_LIMITATIONS | analyze 0 errors |

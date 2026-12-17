# TRANSLATION_SYSTEM_GUIDE_AR.md — دليل نظام الترجمة
المسار: backend/src/modules/localization/ (glossary · templates · provider · service) + الوثيقة المرجعية الكاملة: documentation/21_TRANSLATION_LOCALIZATION_AR.md.
خلاصة سريعة: المحلل يكتب بالعربية → طابور لكل (محتوى، لغة، إصدار) → مزود (auto: zai-cli→openai→builtin) → بوابة قبول (فارغ/لغة/أرقام/رموز) → completed أو partial/needs_review → التقديم بلغة user.language عبر REST وWS وPush.
اللغات: ar مصدر، en/tr هدفان. إضافة لغة رابعة: 21_… قسم 9. الإدارة: تبويب 🌐 في اللوحة (اللغات/المزود+اختبار اتصال/القاموس/المراجعة/الفاشلة/محاكاة الأعطال).

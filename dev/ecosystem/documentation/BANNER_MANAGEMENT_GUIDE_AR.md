# BANNER_MANAGEMENT_GUIDE_AR.md
اللوحة → الإعلانات (/api/ads/banners CRUD): عنوان/وصف/CTA بثلاث لغات + صورة (رفع بفحص MIME/حجم 1.5MB أو https) + جدولة بداية/نهاية + أولوية + مواضع + استهداف مدمج (tier/guest+platform+languages[]).
التتبع: POST /banners/impression|click (عام، للضيوف أيضاً) → التحليلات: impressions/unique/clicks/CTR حسب اللغة والمنصة + سجل تعديلات.
الوصول للتطبيقات: GET /banners?lang=&platform=&position= — يتحدث فوراً دون إعادة بناء.

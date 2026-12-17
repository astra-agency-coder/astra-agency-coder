# نظام الإعلانات والبانرات — ADVERTISEMENT_SYSTEM_AR.md

## الموقع في المعمارية

- **الإدارة**: Command Center → `POST/PATCH /api/ads/banners` + `GET /api/ads/analytics` (صلاحية admin.ads، العمليات المؤثرة حساسة مع سبب).
- **العرض**: AYZR User → `GET /banners` (مفلترة حياً) + `POST /ads/impression|click` (قياس).
- الموضع الوحيد المعتمد: مكانه المخصص في الصفحة الرئيسية لتطبيق User — لا إعلانات في صفحات أخرى دون إعداد صريح من المالك.

## بنية الإعلان

| الحقل | القيم |
|---|---|
| name (داخلي) / title / subtitle | نصوص |
| imageUrl | https فقط |
| type | image_only · image_title · image_title_subtitle · image_title_subtitle_button · text_card |
| ctaLabel + ctaKind + ctaRoute | internal_route (`/path`) · website_url / custom_https (`https://` إلزامي) · deep_link (`ayzr://` أو `https://ayzr.app/`) |
| schedule | start/end اختياريين |
| targeting | audience (all/free/pro/vip) · platform (all/android/ios) · language |
| status / order | active/draft/archived/hidden · ترتيب حر (لا حد أعلى لعدد الإعلانات) |

## قواعد الروابط (مطبقة على الخادم ومُختبرة)

- رفض `javascript:` وأي مخطط غير موثوق (400 scheme_not_allowed).
- website_url/custom_https تتطلب HTTPS صريحاً.
- internal_route يقبل مساراً داخلياً فقط (`^/…`) — منع Open Redirect.
- deep_link مقصور على مخطط `ayzr://` أو `https://ayzr.app/`.
- الوجهة لا تُعرض لمستخدم لا يملك صلاحيتها (الفلترة بالباقة قبل الإرسال).

## دورة العرض في التطبيق

1. `GET /banners` مع ترويسة X-Platform ولغة → الخادم يرشح: status=active ∧ ضمن schedule ∧ مطابق targeting ∧ ترتيب المالك.
2. Carousel بأنواع التصميم المدعومة، تعامل آمن مع فشل تحميل الصور (placeholder ثم إخفاء).
3. عند الظهور الفعلي: `POST /ads/impression {banner_id}` — عند الضغط: `POST /ads/click` ثم فتح الوجهة (داخلي عبر التنقل، خارجي عبر المتصفح، Deep Link عبر معالج التطبيق).

## التحليلات

`GET /api/ads/analytics` يعيد لكل إعلان: impressions، clicks، **CTR محسوب من الأحداث المسجلة فقط**، breakdown حسب المنصة وحسب الباقة، مع ملاحظة صريحة أن الظهور يعتمد على إرسال التطبيق للحدث (لا افتراض). إجماليات عامة أعلى الاستجابة. الإعلانات المنتهية لا تُحذف — تبقى في السجلات وأرشفتها بحالة archived.

## أمثلة الاستخدام المعتمدة

- «انضم إلينا» → website_url خارجي. «اكتشف اشتراكات AYZR» → deep_link صفحة الاشتراك. «تعرّف على ميزة جديدة» → internal_route صفحة الشرح أو رابط خارجي — كلها تُبنى من اللوحة دون كود.

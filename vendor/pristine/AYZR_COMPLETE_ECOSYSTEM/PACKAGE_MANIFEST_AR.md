# PACKAGE_MANIFEST_AR.md — بيان الحزمة

الإصدار: AYZR_COMPLETE_ECOSYSTEM v1.0.0 · تاريخ التأسيس: 2026-12-16

## المحتويات والمتطلبات

| المسار | المحتوى | التقنية | المتطلبات | نقطة التشغيل |
|---|---|---|---|---|
| applications/AYZR_USER_MOBILE | تطبيق المتداول + FCM مدمج (push_service + رحلة الإذن) | Flutter 3.24+/Dart 3.14 | Flutter SDK (+google-services.json لتفعيل Push — 08) | flutter run (dart-define: API_BASE_URL/SOCKET_URL) |
| applications/AYZR_ANALYST | مساحة عمل المحلل | Flutter | Flutter SDK | flutter run (API_BASE_URL) |
| applications/AYZR_SUPPORT | لوحة الموظفين | Flutter | Flutter SDK | flutter run (API_BASE_URL) |
| applications/AYZR_COMMAND_CENTER | لوحة المالك (server+web+tests+docs) | Node ≥18 صفر اعتماديات | Node | server: npm start · أو عبر المركزي (15) |
| applications/AYZR_USER_WEB | **غير مرفق** | — | — | — |
| websites/AYZR_FX_OFFICIAL_WEBSITE | **غير مرفق** | — | — | — |
| backend/AYZR_CENTRAL_BACKEND | المركزي: 7 بوابات + إشعارات + تدقيق + 46 اختبار + E2E + حمل | Node ≥18 صفر اعتماديات | Node | npm run seed → npm start (:8950) |
| notification_system | معمارية + قوالب مزودين (FCM/APNs/Web Push بلا أسرار) | — | مفاتيح بيئة الخادم (08) | — |
| database | schema + migrations PostgreSQL + بذر مرجعي | PostgreSQL 14+ (إنتاج) / JSON (مرجعي) | — | — |
| infrastructure | Dockerfile + docker-compose + مجلدات النشر/المراقبة/النسخ | Docker | Docker | docker compose up |
| tests | unit/integration/end_to_end/load + نتائج الحمل الفعلية | Node --test | Node | backend: npm test |
| documentation | 20 وثيقة عربية مرقمة | Markdown | — | — |

## ملفات الإعداد

- `backend/AYZR_CENTRAL_BACKEND/env.example` — كل متغيرات الخادم (أسرار فارغة).
- `notification_system/provider_configuration_templates/` — google-services.as-provided.json + apns-env.example.txt + خطوات الربط.
- `.env.example` نسخة مختصرة في الجذر.

## Lockfiles والاعتماديات

- Backend/CC: **صفر اعتماديات** — لا node_modules مطلوب (لاثبات).
- Flutter: pubspec.lock مرفق لكل تطبيق؛ `flutter pub get` يجلب من pub.dev عند البناء (اتصال مطلوب مرة واحدة).
- لا مجلدات Cache ولا مخرجات Build في الحزمة.

## سلامة الحزمة (منفذة قبل التسليم)

1. فك في مجلد نظيف ✓ · 2. تشغيل Backend من الحزمة المستخرجة (بذر + /health) ✓ · 3. فحص أسرار آلي (مفتاح الخدمة/private keys/كلمات مرور) ✓ · 4. مطابقة التعليمات للبنية الفعلية ✓

## الأحجام التقريبية

Backend ~250KB (مصدر) · التطبيقات الثلاثة ~7MB إجمالاً (مصادر Flutter كاملة بأصولها) · CC ~400KB · التوثيق ~120KB.

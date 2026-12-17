# AYZR COMPLETE ECOSYSTEM — الحزمة الموحدة النهائية

حزمة تسليم تضم **مشاريع مستقلة** فوق Backend مركزي واحد. ابدأ من هنا.

## البنية

```text
AYZR_COMPLETE_ECOSYSTEM/
├── applications/
│   ├── AYZR_USER_MOBILE/       ← Flutter (مصدر v4 المعتمد) + FCM مدمج
│   ├── AYZR_USER_WEB/          ← غير مرفق — README يوضح (لا بديل مُختلق)
│   ├── AYZR_ANALYST/       ← Flutter (المصدر الأصلي الكامل)
│   ├── AYZR_SUPPORT/           ← Flutter (المصدر الأصلي الكامل)
│   └── AYZR_COMMAND_CENTER/    ← لوحة المالك (server + web + tests)
├── websites/AYZR_FX_OFFICIAL_WEBSITE/  ← غير مرفق — README يوضح
├── backend/AYZR_CENTRAL_BACKEND/       ← المنظومة المركزية + الاختبارات + الحمل
├── infrastructure/ (docker/deployment/monitoring/backup)
├── notification_system/ (معمارية + قوالب مزودين + android/ios/web + توثيق)
├── database/ (schema/migrations/seeds_for_testing)
├── tests/ (unit/integration/end_to_end/load — نتائج فعلية)
├── documentation/ (20 وثيقة مرقمة بالعربية)
├── AYZR_PROJECT_INVENTORY_AR.md · AYZR_SYSTEM_INTEGRATION_MAP.md · AYZR_AUDIT_REPORT_AR.md
└── PACKAGE_MANIFEST_AR.md · env.example
```

## تشغيل سريع (5 دقائق)

```bash
cd backend/AYZR_CENTRAL_BACKEND
npm run seed && npm start          # :8950 — يطبع أسرار TOTP
cd applications/AYZR_USER_MOBILE && flutter pub get && flutter run --dart-define=API_BASE_URL=http://<خادمك>:8950
cd ../AYZR_ANALYST && flutter pub get && flutter run --dart-define=API_BASE_URL=http://<خادمك>:8950
cd ../AYZR_SUPPORT && flutter pub get && flutter run --dart-define=API_BASE_URL=http://<خادمك>:8950
```
تفصيل كل خطوة (وCommand Center بالوضعين): `documentation/15_BUILD_AND_RUN_GUIDE_AR.md`.

## الترتيب المقترح للقراءة

1. `documentation/01_PROJECT_OVERVIEW_AR.md` → 02 الجرد → 03 المعمارية
2. `AYZR_AUDIT_REPORT_AR.md` — ما فُحص، ما أُصلح، ما يحتاج قرارك
3. `documentation/08_NOTIFICATION_SETUP_AR.md` — **خطوة Firebase الدقيقة الواحدة** (تطابق الحزمة) وربط مفتاح الخدمة على الخادم
4. `documentation/20_FINAL_ACCEPTANCE_REPORT_AR.md` — حالة القبول النهائية بلا تجميل

## قواعد صارمة ملتزم بها في هذه الحزمة

- لا أسرار إنتاج (فُحص آلياً قبل التغليف) — مفتاح حساب الخدمة على الخادم فقط.
- لا دمج بين التطبيقات — استقلالية كاملة + Backend مشترك بصلاحيات خادمية.
- لا بيانات وهمية في الإنتاج — البذر مرجعي للاختبار والتشغيل المحلي فقط.
- لا ادعاءات غير مقاسة — كل «نجح» له اختبار، وكل متطلب خارجي موثق بحدوده.

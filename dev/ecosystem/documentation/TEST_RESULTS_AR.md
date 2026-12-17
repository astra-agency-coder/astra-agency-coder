# TEST_RESULTS_AR.md — نتائج الاختبارات الفعلية
| المجموعة | النتيجة | الدليل |
|---|---|---|
| Backend: وحدة + تكامل + توطين + جودة + E2E (7) | **71/71 pass** | tests/reports/backend_final_regression.log |
| Guest Access (5) + VPS Features (6) | **ضمن الـ71** | guest_access_tests.log · vps_features_tests.log |
| Flutter Mobile | analyze **0 errors** · tests **43/43** | flutter_mobile_*.log |
| Flutter Analyst | analyze **0 errors** · tests **38/38** | flutter_analyst_*.log |
| Flutter Support | analyze **0 errors** | flutter_support_analyze.log |
| MCP client حقيقي (stdio) | initialize/tools/call ✓ (spot حقيقي عند توفر الشبكة) | site.js? لا — تشغيل مباشر موثق في التقرير |
| Migrations SQL | 3 ملفات منفذة فعلياً (pg-mem) | تشغيل موثق |
| E2E-H الموقع | 24 صفحة · سلامة FILL ✓ | تشغيل مباشر |
| APK build / Docker run / Web Push / Google OAuth | **Not Tested هنا** — Requires External Credentials/Tools | KNOWN_LIMITATIONS |

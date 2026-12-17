# VPS_DEPLOYMENT_GUIDE_AR.md — خطوات عملية على Ubuntu 24.04 (2vCPU/4GB)
1. scp AYZR_COMPLETE_ECOSYSTEM_VPS_READY.zip root@SERVER:/opt && cd /opt && unzip -q … && cd AYZR_COMPLETE_ECOSYSTEM_VPS_READY
2. cp env.example .env && bash infrastructure/scripts/generate-secrets.sh → عدّل .env (النطاقات/بريد حساب الخدمة)
3. bash infrastructure/scripts/install.sh   (Docker + migrations + تشغيل أساسي)
4. DNS: ayzr.app / api.ayzr.app / app.ayzr.app / admin.ayzr.app → IP الخادم
5. bash infrastructure/scripts/configure.sh  (HTTPS certbot + حساب المالك: docker compose exec central-api node scripts/create-owner.js)
6. bash infrastructure/scripts/health-check.sh
7. اختبار: الموقع ayzr.app · الويب app.ayzr.app (ابدأ كضيف ✓) · اللوحة admin.ayzr.app (MFA)
8. الباكاب: cron backup.sh + نسخة خارجية
ملاحظة موارد: 4GB كافية للملف الأساسي؛ فعّل profile --full لMCP فقط عند الحاجة؛ راقب diagnose.sh.

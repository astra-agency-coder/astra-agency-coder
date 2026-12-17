# SECURITY_AND_PRODUCTION_CHECKLIST_AR.md
- [x] بلا أسرار بالحزمة (فحص آلي قبل التسليم) · .env محلي فقط + generate-secrets.sh
- [x] SEED_ON_BOOT=false افتراضياً + فحص رفض الإنتاج بإعدادات تطوير (AD: موثق في config)
- [x] MFA مالك · Token Rotation · revocation · Rate limits · Audit chains
- [x] CSRF admin · Cookie HttpOnly · تصعيد إعادة التحقق للعمليات الحساسة
- [x] رفع صور بفحص MIME/حجم · روابط خارجية https فقط
- [ ] HTTPS/شهادات: certbot على VPS (موثق في configure.sh) — لا ادعاء قبل الإصدار
- [ ] Docker networks عزل PG/Redis عن العامة (compose: internal فقط ✓ منفذ 127.0.0.1 للنشر)

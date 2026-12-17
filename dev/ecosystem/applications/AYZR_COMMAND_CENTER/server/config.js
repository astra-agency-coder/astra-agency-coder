'use strict';
/**
 * AYZR Command Center — الإعدادات المركزية.
 * المصادر بالترتيب: متغيرات البيئة ← server/config.local.json (غير مرفوع للـZIP) ← القيم الافتراضية الآمنة.
 * لا تضع أسرار الإنتاج في الكود أبداً؛ استخدم config.local.json أو متغيرات البيئة.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

const DEFAULTS = {
  PORT: 8911,
  HOST: '127.0.0.1',
  // اسم النطاق الإداري المستقل (للعرض والتوثيق فقط)
  ADMIN_DOMAIN: 'admin.ayzr.com',
  // إنتاج: true (Cookies آمنة عبر HTTPS). التطوير المحلي: false
  COOKIE_SECURE: 'false',
  // مدة الخمول قبل إنهاء الجلسة (دقائق) والمدة المطلقة (ساعات)
  SESSION_IDLE_MINUTES: 30,
  SESSION_ABSOLUTE_HOURS: 12,
  // نافذة الصلاحية المرتفعة (إعادة التحقق) بالدقائق
  ELEVATION_MINUTES: 5,
  // حد محاولات الدخول الفاشلة لكل (بريد+IP) ثم قفل مؤقت
  LOGIN_MAX_FAILS: 5,
  LOGIN_LOCKOUT_MINUTES: 15,
  // مسار مخزن البيانات المرجعي (JSON) وملفات السجل غير القابل للتعديل
  STORE_PATH: path.join(ROOT, 'data', 'store.json'),
  AUDIT_LOG_PATH: path.join(ROOT, 'data', 'audit.log'),
  LEDGER_LOG_PATH: path.join(ROOT, 'data', 'ledger.log'),
  // بذر البيانات المرجعية تلقائياً عند أول تشغيل إذا كان المخزن فارغاً
  SEED_ON_BOOT: 'true',
  // الربط الاختياري بالـBackend الحالي (خادم مرجعي AYZR Support على 8901 مثلًا).
  // عند ضبطه تجلب وحدات Support/Overview بياناتها الحية منه؛ وإلا تعمل على المخزن المرجعي المحلي.
  AYZR_SUPPORT_API_URL: '',
  SUPPORT_API_EMAIL: '',
  SUPPORT_API_PASSWORD: '',
  SUPPORT_API_MFA_CODE: '',
  // الربط الحي بالـBackend المركزي (AYZR Central Backend على 8950 مثلًا) — لمسار التوطين والترجمة
  // بلا أي بيانات وهمية: عند عدم الضبط أو تعذر الوصول تعيد المسارات 503 صادقة مع السبب.
  AYZR_CENTRAL_API_URL: '',
  CENTRAL_API_EMAIL: '',          // بريد مالك/موظف بصلاحيات translations في Backend المركزي
  CENTRAL_API_PASSWORD: '',
  CENTRAL_API_MFA_CODE: '',
  // تطوير فقط: إظهار كود TOTP الحالي على شاشة الدخول (لا تفعّل في الإنتاج)
  DEV_TOTP_HELPER: 'false',
};

let fileCfg = {};
const localFile = path.join(__dirname, 'config.local.json');
if (fs.existsSync(localFile)) {
  try { fileCfg = JSON.parse(fs.readFileSync(localFile, 'utf8')); } catch { /* تجاهل ملف تالف */ }
}

const cfg = {};
for (const [k, v] of Object.entries(DEFAULTS)) {
  const src = process.env[k] !== undefined ? process.env[k] : (fileCfg[k] !== undefined ? fileCfg[k] : v);
  cfg[k] = src;
}
cfg.PORT = parseInt(cfg.PORT, 10) || 8911;
cfg.COOKIE_SECURE = String(cfg.COOKIE_SECURE) === 'true' || String(cfg.COOKIE_SECURE) === '1';
cfg.SEED_ON_BOOT = String(cfg.SEED_ON_BOOT) === 'true';
cfg.DEV_TOTP_HELPER = String(cfg.DEV_TOTP_HELPER) === 'true';
cfg.SESSION_IDLE_MINUTES = parseInt(cfg.SESSION_IDLE_MINUTES, 10) || 30;
cfg.SESSION_ABSOLUTE_HOURS = parseFloat(cfg.SESSION_ABSOLUTE_HOURS) || 12;
cfg.ELEVATION_MINUTES = parseInt(cfg.ELEVATION_MINUTES, 10) || 5;
cfg.LOGIN_MAX_FAILS = parseInt(cfg.LOGIN_MAX_FAILS, 10) || 5;
cfg.LOGIN_LOCKOUT_MINUTES = parseInt(cfg.LOGIN_LOCKOUT_MINUTES, 10) || 15;

module.exports = cfg;

'use strict';
/**
 * إعدادات AYZR Central Backend.
 * المصادر بالترتيب: متغيرات البيئة ← config.local.json (غير مرفوع) ← الافتراضات الآمنة.
 * لا أسرار إنتاج في الكود — كل الأسرار عبر البيئة/Secret Manager.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

const DEFAULTS = {
  PORT: 8950,
  HOST: '127.0.0.1',
  // أصول التوكنات (HMAC) — للإنتاج: قيم عشوائية طويلة من البيئة فقط
  ACCESS_TOKEN_SECRET: 'dev-access-secret-change-me',
  REFRESH_TOKEN_SECRET: 'dev-refresh-secret-change-me',
  ACCESS_TOKEN_TTL_MIN: 15,           // Access قصير العمر
  REFRESH_TOKEN_TTL_DAYS: 30,         // جلسة مستمرة: Refresh مع Rotation
  REFRESH_REUSE_WINDOW_SEC: 60,       // نافذة إعادة استخدام كشفها
  // تخزين كلمات المرور والأسرار (scrypt — ذاكرة-عالية، بديل Argon2id بدون اعتماديات؛ موثق في SECURITY_GUIDE)
  SCRYPT_N: 16384, SCRYPT_R: 8, SCRYPT_P: 1,
  RATE_LOGIN_MAX: 12, RATE_LOGIN_WINDOW_SEC: 60, RATE_REGISTER_MAX: 20,
  RATE_RECOVERY_MAX: 5, RATE_RECOVERY_WINDOW_SEC: 300,
  RATE_GLOBAL_MAX: 600, RATE_GLOBAL_WINDOW_SEC: 60,
  STORE_PATH: path.join(ROOT, 'data', 'store.json'),
  AUDIT_LOG_PATH: path.join(ROOT, 'data', 'audit.log'),
  LEDGER_LOG_PATH: path.join(ROOT, 'data', 'ledger.log'),
  OUTBOX_PATH: path.join(ROOT, 'data', 'outbox.jsonl'),
  FILES_DIR: path.join(ROOT, 'data', 'files'),
  SEED_ON_BOOT: 'true',
  // محولات الإشعارات — بدون ضبط تعمل بأمانة بحالة no_provider_configured
  FCM_PROJECT_ID: '', FCM_SERVICE_EMAIL: '', FCM_PRIVATE_KEY: '',   // FCM HTTP v1 (OAuth2)
  APNS_KEY_ID: '', APNS_TEAM_ID: '', APNS_KEY_P8: '', APNS_BUNDLE: '', APNS_ENV: 'sandbox',
  // وضع إخلاء المسؤولية الافتراضي
  DISCLAIMER_VERSION: '1.0.0',
};

let fileCfg = {};
const localFile = path.join(__dirname, 'config.local.json');
if (fs.existsSync(localFile)) { try { fileCfg = JSON.parse(fs.readFileSync(localFile, 'utf8')); } catch { } }

const cfg = {};
for (const [k, v] of Object.entries(DEFAULTS)) cfg[k] = process.env[k] !== undefined ? process.env[k] : (fileCfg[k] !== undefined ? fileCfg[k] : v);
cfg.PORT = parseInt(cfg.PORT, 10) || 8950;
cfg.ACCESS_TOKEN_TTL_MIN = parseInt(cfg.ACCESS_TOKEN_TTL_MIN, 10) || 15;
cfg.REFRESH_TOKEN_TTL_DAYS = parseFloat(cfg.REFRESH_TOKEN_TTL_DAYS) || 30;
cfg.REFRESH_REUSE_WINDOW_SEC = parseInt(cfg.REFRESH_REUSE_WINDOW_SEC, 10) || 60;
cfg.SCRYPT_N = parseInt(cfg.SCRYPT_N, 10) || 16384;
for (const k of ['RATE_LOGIN_MAX', 'RATE_RECOVERY_MAX', 'RATE_GLOBAL_MAX', 'RATE_REGISTER_MAX']) cfg[k] = parseInt(cfg[k], 10) || 5;
for (const k of ['RATE_LOGIN_WINDOW_SEC', 'RATE_RECOVERY_WINDOW_SEC', 'RATE_GLOBAL_WINDOW_SEC']) cfg[k] = parseInt(cfg[k], 10) || 60;
cfg.SEED_ON_BOOT = String(cfg.SEED_ON_BOOT) === 'true';
cfg.DISCLAIMER_VERSION = String(cfg.DISCLAIMER_VERSION);

module.exports = cfg;

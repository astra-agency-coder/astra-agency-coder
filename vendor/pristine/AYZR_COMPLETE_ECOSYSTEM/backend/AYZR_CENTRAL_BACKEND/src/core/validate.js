'use strict';
/** التحقق من المدخلات: قواعد اسم المستخدم، سياسة كلمة المرور، الهاتف E.164، الروابط الآمنة (منع Open Redirect/JS URIs). */
'use strict';

const RESERVED_USERNAMES = new Set(['admin', 'administrator', 'root', 'owner', 'ayzr', 'support', 'analyst', 'moderator', 'staff', 'api', 'system', 'me', 'null', 'undefined', 'official', 'team', 'security', 'help', 'login', 'register', 'recovery']);

const USERNAME_RE = /^[a-z0-9_]{4,24}$/;

function validateUsername(username, store) {
  const u = String(username || '').trim().toLowerCase();
  if (!u) return { ok: false, error: 'username_required' };
  if (!USERNAME_RE.test(u)) return { ok: false, error: 'username_invalid', rule: '4-24 حرفاً لاتينياً صغيراً/أرقام/شرطة سفلية فقط، يبدأ بحرف' };
  if (/^[0-9_]/.test(u)) return { ok: false, error: 'username_invalid_start' };
  if (/__/.test(u)) return { ok: false, error: 'username_invalid_underscores' };
  if (RESERVED_USERNAMES.has(u)) return { ok: false, error: 'username_reserved' };
  if (store.data.accounts.some(a => a.username === u)) return { ok: false, error: 'username_taken' };
  return { ok: true, username: u };
}

function passwordPolicy(pw) {
  const p = String(pw || '');
  if (p.length < 10) return { ok: false, error: 'weak_password', rule: '10+ أحرف' };
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p)) return { ok: false, error: 'weak_password', rule: 'حرف كبير وصغير ورقم على الأقل' };
  if (/^(?:password|123456|qwerty|ayzr)/i.test(p)) return { ok: false, error: 'weak_password_common' };
  return { ok: true };
}

/** توحيد الهاتف إلى E.164 قدر الإمكان مع رمز الدولة: {ok, e164, digits} */
function normalizePhone(raw, defaultCountryCode = '+966') {
  let s = String(raw || '').replace(/[\s\-().]/g, '');
  if (!s) return { ok: false, error: 'phone_required' };
  let cc = '';
  if (s.startsWith('+')) {
    s = '+' + s.slice(1).replace(/[^0-9]/g, '');
  } else {
    cc = String(defaultCountryCode).replace(/[^0-9]/g, '');
    s = s.replace(/[^0-9]/g, '');
    if (s.startsWith('00')) s = s.slice(2);
    s = '+' + cc + s;
  }
  const digits = s.slice(1);
  if (!/^\+[0-9]{7,15}$/.test(s)) return { ok: false, error: 'phone_invalid' };
  return { ok: true, e164: s, digits, countryCode: '+' + digits.slice(0, digits.length - Math.min(9, digits.length)) };
}

const SAFE_ROUTE_RE = /^\/[a-zA-Z0-9_\-/.]*$/;                 // مسار داخلي فقط
function validateAdDestination(kind, value) {
  const v = String(value || '').trim();
  if (kind === 'internal_route') {
    if (!SAFE_ROUTE_RE.test(v)) return { ok: false, error: 'route_invalid' };
    return { ok: true, value: v };
  }
  if (kind === 'website_url' || kind === 'custom_https') {
    let u;
    try { u = new URL(v); } catch { return { ok: false, error: 'url_invalid' }; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, error: 'scheme_not_allowed' };
    if (u.protocol === 'http:') return { ok: false, error: 'https_required' };
    return { ok: true, value: u.toString() };
  }
  if (kind === 'deep_link') {
    if (!/^ayzr:\/\//.test(v) && !/^https:\/\/ayzr\.app\//.test(v)) return { ok: false, error: 'deeplink_invalid' };
    return { ok: true, value: v };
  }
  return { ok: false, error: 'kind_invalid' };
}

// قنوات الدعم: Telegram username / WhatsApp E.164
function validateTelegramUsername(u) {
  const s = String(u || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(s)) return { ok: false, error: 'telegram_invalid' };
  return { ok: true, username: s };
}
function validateWhatsAppPhone(p) {
  const r = normalizePhone(p);
  return r.ok ? { ok: true, phoneE164: r.e164 } : r;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function validEmail(e) { return EMAIL_RE.test(String(e || '').trim()); }

module.exports = { validateUsername, passwordPolicy, normalizePhone, validateAdDestination, validateTelegramUsername, validateWhatsAppPhone, validEmail, RESERVED_USERNAMES };

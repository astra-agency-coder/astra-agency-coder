'use strict';
/**
 * التشفير والمصادقة المفتاحية — Node crypto فقط (صفر اعتماديات).
 * • كلمات المرور: scrypt (ذاكرة-عالية، معتمد OWASP). Argon2id يتطلب اعتمادية خارجية غير متاحة
 *   في بيئة صفر-اعتماديات — البديل موثق في SECURITY_GUIDE_AR.md ومسار الإنتاج يسمح بتبديله.
 * • إجابات الاسترداد: hash مستقل بملح + توحيد إجباري (trim, lowercase, collapse spaces, إزالة تشكيل عربي، أرقام عربية→إنجليزية).
 * • Access Token: HMAC-SHA256 موقّع (payload.signature) قصير العمر.
 * • Refresh Token: opaque عشوائي، يخزن hash فقط، مع Rotation وكشف إعادة الاستخدام.
 * • TOTP RFC-6238 لموظفي الدعم/المالك (عقد Support القائم يفرض MFA).
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config');

const SCRYPT_OPTS = () => ({ N: cfg.SCRYPT_N, r: cfg.SCRYPT_R, p: cfg.SCRYPT_P });

function scryptHash(secret, saltHex) {
  return crypto.scryptSync(String(secret), Buffer.from(saltHex, 'hex'), 64, SCRYPT_OPTS()).toString('hex');
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: scryptHash(password, salt) };
}
function verifyPassword(password, salt, hash) {
  if (!salt || !hash) return false;
  const t = scryptHash(password, salt);
  const a = Buffer.from(t), b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// توحيد إجابات أسئلة الاسترداد قبل المقارنة (ضد الاختلافات التافهة)
function normalizeAnswer(s) {
  let x = String(s || '').trim().toLowerCase();
  x = x.replace(/[\u0640-\u065F\u0670]/g, '')            // التشكيل العربي
       .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))  // أرقام عربية-هندية
       .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))  // أرقام فارسية
       .replace(/ة/g, 'ه').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
       .replace(/\s+/g, ' ');
  return x;
}
function hashRecoveryAnswer(answer) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: scryptHash(normalizeAnswer(answer), salt) };
}
function verifyRecoveryAnswer(answer, salt, hash) {
  if (!salt || !hash) return false;
  const t = scryptHash(normalizeAnswer(answer), salt);
  const a = Buffer.from(t), b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function randomHex(n) { return crypto.randomBytes(Math.ceil(n / 2)).toString('hex').slice(0, n); }
function randomToken(bytes = 32) { return crypto.randomBytes(bytes).toString('base64url'); }
function sha256Hex(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }

// ---------- Access Token (HMAC موقّع) ----------
function signAccessToken(payload, ttlMin) {
  const body = { ...payload, iat: Date.now(), exp: Date.now() + ttlMin * 60000, jti: randomHex(12) };
  const b = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto.createHmac('sha256', cfg.ACCESS_TOKEN_SECRET).update(b).digest('base64url');
  return `${b}.${sig}`;
}
function verifyAccessToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [b, sig] = parts;
  const expect = crypto.createHmac('sha256', cfg.ACCESS_TOKEN_SECRET).update(b).digest('base64url');
  const a = Buffer.from(sig), e = Buffer.from(expect);
  if (a.length !== e.length || !crypto.timingSafeEqual(a, e)) return null;
  try {
    const body = JSON.parse(Buffer.from(b, 'base64url').toString('utf8'));
    if (!body.exp || body.exp < Date.now()) return null;
    return body;
  } catch { return null; }
}

// ---------- TOTP (لموظفي الدعم والمالك — عقد Support القائم) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function totpAt(secretB32, ms) {
  const step = Math.floor((ms || Date.now()) / 30000);
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', Buffer.from(String(secretB32 || ''), 'utf8')).update(buf).digest();
  const off = h[h.length - 1] & 0xf;
  const code = (((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3]) % 1e6;
  return String(code).padStart(6, '0');
}
function verifyTotp(secretB32, code) {
  const now = Date.now();
  return [0, -1, 1].some(d => totpAt(secretB32, now + d * 30000) === String(code || '').trim());
}
function newTotpSecret() { return base32Encode(crypto.randomBytes(15)).replace(/[^A-Z2-7]/g, 'A'); }

// APNs provider token (JWT ES256) — بتوقيع Node الأصلي (P-256) بدون اعتماديات
function apnsProviderToken(keyPem, keyId, teamId) {
  const header = Buffer.from(JSON.stringify({ alg: 'ES256', kid: keyId })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) })).toString('base64url');
  const signer = crypto.createSign('sha256');
  signer.update(`${header}.${payload}`);
  const der = signer.sign(keyPem);
  // DER → r||s (64 بايت) كما تتطلب APNs
  let rStart = der[1] > 0x80 ? 3 : 2; const rLen = der[rStart - 1]; const r = der.slice(rStart, rStart + rLen);
  const sIdx = rStart + rLen + 2; const sLen = der[sIdx - 1]; const s = der.slice(sIdx, sIdx + sLen);
  const sig = Buffer.concat([Buffer.from(r.padStart(32, 0)), Buffer.from(s.padStart(32, 0))]).toString('base64url');
  return `${header}.${payload}.${sig}`;
}

module.exports = {
  hashPassword, verifyPassword, normalizeAnswer, hashRecoveryAnswer, verifyRecoveryAnswer,
  randomHex, randomToken, sha256Hex,
  signAccessToken, verifyAccessToken,
  totpAt, verifyTotp, newTotpSecret, apnsProviderToken, scryptHash,
};

'use strict';
/**
 * طبقة الأمان: كلمات المرور (scrypt) + TOTP حقيقي RFC-6238 + الجلسات + CSRF + تحديد المعدل.
 * الجلسات: كوكي HttpOnly + SameSite=Strict، دوران المعرف عند الدخول والترقية، مهلة خمول ومهلة مطلقة، إبطال فوري.
 * كود TOTP مشتق من سر base32 لكل حساب — متوافق مع Google Authenticator / Authy.
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config');

// ---------- كلمات المرور ----------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, hash) {
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 });
  const ref = Buffer.from(hash, 'hex');
  return test.length === ref.length && crypto.timingSafeEqual(test, ref);
}

// ---------- Base32 (RFC 4648) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function base32Decode(str) {
  let bits = 0, val = 0; const out = [];
  for (const c of String(str).toUpperCase().replace(/=+$/, '')) {
    const i = B32.indexOf(c); if (i < 0) continue;
    val = (val << 5) | i; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

// ---------- TOTP (RFC 6238, SHA-1, خطوة 30ث، نافذة ±1) ----------
function totpAt(secretB32, ms) {
  const step = Math.floor((ms || Date.now()) / 30000);
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32Decode(secretB32)).update(buf).digest();
  const off = h[h.length - 1] & 0xf;
  const code = (((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3]) % 1e6;
  return String(code).padStart(6, '0');
}
function verifyTotp(secretB32, code) {
  const now = Date.now();
  return [0, -1, 1].some(d => crypto.timingSafeEqual(Buffer.from(totpAt(secretB32, now + d * 30000)), Buffer.from(String(code || '').trim())));
}
function newTotpSecret() { return base32Encode(crypto.randomBytes(20)); }
function otpauthUri(label, secret, issuer) { return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`; }

// ---------- الجلسات ----------
// sid → { token (يدور), accountId, isOwner, email, name, roles, createdAt, lastSeen, elevatedUntil, ip, ua, revoked }
const sessions = new Map();
const CSRF_BY_SID = new Map();

function createSession(account, ip, ua) {
  const sid = crypto.randomBytes(24).toString('hex');
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(sid, {
    sid, token, accountId: account.id, isOwner: !!account.isOwner, email: account.email,
    name: account.name, roles: account.roles || [], createdAt: Date.now(), lastSeen: Date.now(),
    elevatedUntil: 0, ip: ip || '', ua: ua || '', revoked: false,
  });
  CSRF_BY_SID.set(sid, crypto.randomBytes(24).toString('hex'));
  return sessions.get(sid);
}

// دوران معرف الجلسة مع الحفاظ على الهوية (يُستدعى بعد الدخول الناجح أو إعادة التحقق)
function rotateSession(oldSid, account) {
  const old = sessions.get(oldSid);
  if (old) { old.revoked = true; sessions.delete(oldSid); CSRF_BY_SID.delete(oldSid); }
  return createSession(account, old?.ip, old?.ua);
}

function getSession(sid) {
  const s = sid ? sessions.get(sid) : null;
  if (!s || s.revoked) return null;
  const now = Date.now();
  if (now - s.lastSeen > cfg.SESSION_IDLE_MINUTES * 60000) { revokeSession(sid); return null; }
  if (now - s.createdAt > cfg.SESSION_ABSOLUTE_HOURS * 3600000) { revokeSession(sid); return null; }
  s.lastSeen = now;
  return s;
}
function revokeSession(sid) { if (sid) { const s = sessions.get(sid); if (s) s.revoked = true; sessions.delete(sid); CSRF_BY_SID.delete(sid); } }
function revokeAccountSessions(accountId) { for (const [sid, s] of [...sessions]) if (s.accountId === accountId) revokeSession(sid); }
function elevateSession(sid, minutes) { const s = sessions.get(sid); if (s) s.elevatedUntil = Date.now() + minutes * 60000; return s; }
function isElevated(sid) { const s = sessions.get(sid); return !!(s && s.elevatedUntil > Date.now()); }
function csrfFor(sid) { return CSRF_BY_SID.get(sid) || null; }
function activeSessions() { return [...sessions.values()]; }

// ---------- تحديد المعدل (نافذة منزلقة بالذاكرة) ----------
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
  arr.push(now); buckets.set(key, arr);
  return arr.length <= max;
}
// قفل الدخول بعد محاولات فاشلة متكررة
const loginFails = new Map(); // key=email|ip → {count, lockedUntil}
function loginAttemptKey(email, ip) { return `${String(email).toLowerCase()}|${ip}`; }
function isLoginLocked(email, ip) {
  const rec = loginFails.get(loginAttemptKey(email, ip));
  return rec && rec.lockedUntil > Date.now() ? rec : null;
}
function recordLoginFail(email, ip) {
  const k = loginAttemptKey(email, ip);
  const rec = loginFails.get(k) || { count: 0, lockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= cfg.LOGIN_MAX_FAILS) { rec.lockedUntil = Date.now() + cfg.LOGIN_LOCKOUT_MINUTES * 60000; rec.count = 0; }
  loginFails.set(k, rec);
}
function clearLoginFails(email, ip) { loginFails.delete(loginAttemptKey(email, ip)); }

module.exports = {
  hashPassword, verifyPassword, base32Encode, base32Decode, totpAt, verifyTotp, newTotpSecret, otpauthUri,
  sessions, createSession, rotateSession, getSession, revokeSession, revokeAccountSessions,
  elevateSession, isElevated, csrfFor, activeSessions,
  rateLimit, isLoginLocked, recordLoginFail, clearLoginFails,
};

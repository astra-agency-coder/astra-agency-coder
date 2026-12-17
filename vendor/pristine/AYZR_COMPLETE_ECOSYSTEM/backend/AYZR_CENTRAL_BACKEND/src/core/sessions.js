'use strict';
/**
 * الجلسات المستمرة المركزية — Persistent Sessions مع Rotation:
 * • Access Token قصير العمر (HMAC موقّع) + Refresh Token opaque يُخزَّن hash فقط.
 * • Rotation: كل استخدام للـRefresh يصدر زوجاً جديداً ويعطل القديم (خلال نافذة إعادة استخدام قصيرة يُكتشف السرقة ويُبطل العائلة كلها).
 * • ربط بالجهاز (deviceId/platform/ua/ip) + إلغاء فردي/للحساب/لكلمة مرور جديدة.
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config');
const storeMod = require('./store');
const { signAccessToken, verifyAccessToken, randomToken, sha256Hex } = require('./crypto');

let store = null;
function bindStore(s) { store = s; }

function createSession(account, { deviceId, platform, ua, ip }) {
  const refresh = randomToken(40);
  const rec = {
    id: `ses-${crypto.randomBytes(8).toString('hex')}`,
    accountId: account.id, role: account.role,
    deviceId: deviceId || null, platform: platform || 'unknown',
    ua: String(ua || '').slice(0, 160), ip: ip || null,
    refreshHash: sha256Hex(refresh),
    family: crypto.randomBytes(6).toString('hex'),
    createdAt: new Date().toISOString(), lastRefresh: new Date().toISOString(),
    expiresAt: new Date(Date.now() + cfg.REFRESH_TOKEN_TTL_DAYS * 86400000).toISOString(),
    revoked: false, replacedBy: null, reusedDetected: false,
  };
  store.data.sessions.push(rec);
  store.save();
  return { session: rec, refreshToken: refresh, accessToken: accessTokenFor(rec) };
}

function accessTokenFor(sessionRec) {
  return signAccessToken({ sub: sessionRec.accountId, role: sessionRec.role, sid: sessionRec.id }, cfg.ACCESS_TOKEN_TTL_MIN);
}

/** استخدام Refresh مع Rotation + كشف إعادة الاستخدام. يعيد {session, refreshToken, accessToken, rotated:true} أو خطأ. */
function rotateRefresh(rawRefresh, { ua, ip } = {}) {
  const h = sha256Hex(String(rawRefresh || ''));
  const rec = store.data.sessions.find(s => s.refreshHash === h);
  if (!rec) return { error: 'invalid_refresh' };
  if (rec.replacedBy) {
    // إعادة استخدام توكن مُدار مسبقاً = سرقة محتملة → إبطال العائلة كاملة (قبل فحص revoked)
    rec.reusedDetected = true;
    for (const s of store.data.sessions) if (s.family === rec.family) s.revoked = true;
    store.save();
    return { error: 'refresh_reuse_detected', revokedFamily: rec.family };
  }
  if (rec.revoked) return { error: 'invalid_refresh' };
  if (rec.expiresAt < new Date().toISOString()) return { error: 'refresh_expired' };
  const fresh = randomToken(40);
  const newRec = {
    ...rec, id: `ses-${crypto.randomBytes(8).toString('hex')}`,
    refreshHash: sha256Hex(fresh), createdAt: rec.createdAt,
    lastRefresh: new Date().toISOString(), replacedBy: null, reusedDetected: false,
    expiresAt: new Date(Date.now() + cfg.REFRESH_TOKEN_TTL_DAYS * 86400000).toISOString(),
    ua: ua || rec.ua, ip: ip || rec.ip,
  };
  rec.revoked = true; rec.replacedBy = newRec.id;
  store.data.sessions.push(newRec);
  store.save();
  return { session: newRec, refreshToken: fresh, accessToken: accessTokenFor(newRec), rotated: true };
}

function revokeSession(sessionId) {
  const s = store.data.sessions.find(x => x.id === sessionId);
  if (s) { s.revoked = true; store.save(); return true; }
  return false;
}
function revokeAccountSessions(accountId, { exceptSessionId } = {}) {
  let n = 0;
  for (const s of store.data.sessions) {
    if (s.accountId === accountId && !s.revoked && s.id !== exceptSessionId) { s.revoked = true; n++; }
  }
  store.save();
  return n;
}
function activeSessions(accountId) {
  const now = new Date().toISOString();
  return store.data.sessions.filter(s => s.accountId === accountId && !s.revoked && s.expiresAt > now);
}

/** التحقق من Access Token وإرجاع الحساب الحي + الجلسة (تحقق الجلسة غير الملغاة). */
function authenticate(authHeader) {
  const m = /^Bearer\s+(.+)$/.exec(String(authHeader || ''));
  if (!m) return null;
  const payload = verifyAccessToken(m[1]);
  if (!payload) return null;
  const session = store.data.sessions.find(s => s.id === payload.sid);
  if (!session || session.revoked) return null;
  const acc = store.data.accounts.find(a => a.id === payload.sub && a.status === 'active');
  if (!acc) return null;
  return { account: acc, session, payload };
}

module.exports = { bindStore, createSession, rotateRefresh, revokeSession, revokeAccountSessions, activeSessions, authenticate, accessTokenFor };

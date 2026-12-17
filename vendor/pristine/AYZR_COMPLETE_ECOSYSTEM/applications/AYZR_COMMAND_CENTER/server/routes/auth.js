'use strict';
/**
 * مسارات المصادقة: دخول من خطوتين (كلمة المرور ثم MFA إلزامي)، الجلسة، إعادة التحقق للعمليات الحساسة، تغيير كلمة المرور.
 * حساب المالك ROOT منفصل عن حسابات الموظفين ولا يمكن الوصول إليه إلا بمصادقة كاملة + MFA.
 */
'use strict';

const crypto = require('crypto');
const security = require('../lib/security');
const { ok, fail, readBody, sessionCookie, clearCookie, parseCookies, clientIp, json } = require('../lib/http');
const { rolePermissions } = require('../lib/rbac');
const cfg = require('../config');

const mfaTickets = new Map(); // ticket → { accountId, isOwner, at }
const MFA_TTL = 5 * 60000;

function findAccount(store, email) {
  const em = String(email || '').trim().toLowerCase();
  if (store.data.owner && store.data.owner.email === em && store.data.owner.status === 'active') return { ...store.data.owner, isOwner: true };
  const s = store.data.staff.find(x => x.email === em && x.status === 'active');
  return s ? { ...s, isOwner: false } : null;
}

function accountPublic(store, acc) {
  return {
    id: acc.id, isOwner: !!acc.isOwner, name: acc.name, email: acc.email,
    roles: acc.roles || [], permissions: acc.isOwner ? ['*'] : rolePermissions(acc.roles, store).concat(acc.extraPermissions || []).filter(p => !(acc.revokedPermissions || []).includes(p)),
    mfaEnabled: !!acc.mfaEnabled,
  };
}

function recordLogin(store, acc, result, ip, ua, extra) {
  store.data.loginHistory.unshift({ id: `lh-${crypto.randomBytes(4).toString('hex')}`, at: new Date().toISOString(), email: acc?.email || extra?.email || '', name: acc?.name || null, result, ip, device: ua || '', mfa: !!extra?.mfa, error: extra?.error || null });
  store.data.loginHistory = store.data.loginHistory.slice(0, 500);
  store.save();
}

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, sid } = ctx;
  const ip = clientIp(req), ua = req.headers['user-agent'] || '';

  // POST /api/auth/login — الخطوة 1: كلمة المرور
  if (p === '/api/auth/login' && req.method === 'POST') {
    if (!security.rateLimit(`login:${ip}`, 20, 60000)) return fail(res, 429, 'rate_limited');
    const acc = findAccount(store, body.email);
    const locked = security.isLoginLocked(body.email, ip);
    if (locked) {
      audit({ action: 'auth.login', result: 'locked', targetType: 'account', targetId: acc?.id, reason: `قفل مؤقت حتى ${new Date(locked.lockedUntil).toISOString()}`, actorName: acc?.name || body.email });
      return fail(res, 429, 'login_locked', { lockedUntil: new Date(locked.lockedUntil).toISOString() });
    }
    if (!acc || !security.verifyPassword(body.password, acc.passwordSalt, acc.passwordHash)) {
      security.recordLoginFail(body.email, ip);
      recordLogin(store, acc, 'failed', ip, ua, { email: body.email, error: 'wrong_credentials' });
      audit({ action: 'auth.login', result: 'denied', targetType: 'account', targetId: acc?.id || null, targetName: acc?.name, reason: 'بيانات دخول غير صحيحة', actorName: acc?.name || body.email, ip, ua });
      return fail(res, 401, 'invalid_credentials');
    }
    const ticket = crypto.randomBytes(12).toString('hex');
    mfaTickets.set(ticket, { accountId: acc.id, isOwner: !!acc.isOwner, at: Date.now() });
    for (const [t, v] of [...mfaTickets]) if (Date.now() - v.at > MFA_TTL) mfaTickets.delete(t);
    recordLogin(store, acc, 'password_ok', ip, ua, { mfa: false });
    return ok(res, { mfaRequired: true, mfaTicket: ticket });
  }

  // POST /api/auth/mfa — الخطوة 2: رمز TOTP → إنشاء الجلسة
  if (p === '/api/auth/mfa' && req.method === 'POST') {
    if (!security.rateLimit(`mfa:${ip}`, 20, 60000)) return fail(res, 429, 'rate_limited');
    const rec = mfaTickets.get(String(body.mfaTicket || ''));
    if (!rec || Date.now() - rec.at > MFA_TTL) return fail(res, 401, 'invalid_mfa_ticket');
    const acc = rec.isOwner ? (store.data.owner?.status === 'active' ? { ...store.data.owner, isOwner: true } : null) : (store.data.staff.find(x => x.id === rec.accountId && x.status === 'active') || null);
    if (!acc) return fail(res, 401, 'invalid_mfa_ticket');
    if (!acc.mfaEnabled) return fail(res, 403, 'mfa_disabled_forbidden'); // MFA إلزامي — لا دخول بدونه
    if (!security.verifyTotp(acc.mfaSecret, body.code)) {
      audit({ action: 'auth.mfa', result: 'denied', targetType: 'account', targetId: acc.id, targetName: acc.name, reason: 'رمز MFA غير صحيح', actorName: acc.name, ip, ua });
      return fail(res, 401, 'invalid_mfa_code');
    }
    mfaTickets.delete(body.mfaTicket);
    security.clearLoginFails(acc.email, ip);
    // دوران: أي جلسة سابقة لنفس الحساب في هذا المتصفح تُستبدل بجلسة جديدة بمعرف جديد
    const session = security.createSession({ id: acc.id, isOwner: !!acc.isOwner, email: acc.email, name: acc.name, roles: acc.roles || [] }, ip, ua);
    sessionCookie(res, session.sid, cfg.SESSION_ABSOLUTE_HOURS * 3600000);
    recordLogin(store, acc, 'success', ip, ua, { mfa: true });
    audit({ action: 'auth.login', result: 'success', targetType: 'account', targetId: acc.id, targetName: acc.name, reason: acc.isOwner ? 'دخول المالك مع MFA' : 'دخول إداري مع MFA', actorId: acc.id, actorName: acc.name, actorIsOwner: !!acc.isOwner, ip, ua });
    return ok(res, { account: accountPublic(store, acc), csrf: security.csrfFor(session.sid), serverInfo: serverInfo() });
  }

  // GET /api/auth/me
  if (p === '/api/auth/me' && req.method === 'GET') {
    if (!ctx.account) return fail(res, 401, 'unauthorized');
    return ok(res, { account: accountPublic(store, ctx.account), csrf: security.csrfFor(sid), elevated: security.isElevated(sid), serverInfo: serverInfo() });
  }

  // POST /api/auth/logout
  if (p === '/api/auth/logout' && req.method === 'POST') {
    if (ctx.account) audit({ action: 'auth.logout', result: 'success', targetType: 'account', targetId: ctx.account.id, targetName: ctx.account.name, actorId: ctx.account.id, actorName: ctx.account.name, actorIsOwner: !!ctx.account.isOwner, ip, ua });
    security.revokeSession(sid);
    clearCookie(res);
    return ok(res, { ok: true });
  }

  // POST /api/auth/elevate — إعادة التحقق (كلمة المرور + MFA) للعمليات الحساسة
  if (p === '/api/auth/elevate' && req.method === 'POST') {
    if (!ctx.account) return fail(res, 401, 'unauthorized');
    const acc = ctx.account;
    if (!security.verifyPassword(body.password, acc.passwordSalt, acc.passwordHash)) return fail(res, 401, 'invalid_credentials');
    if (!acc.mfaEnabled || !security.verifyTotp(acc.mfaSecret, body.code)) return fail(res, 401, 'invalid_mfa_code');
    security.elevateSession(sid, cfg.ELEVATION_MINUTES);
    const fresh = security.getSession(sid);
    audit({ action: 'auth.elevate', result: 'success', targetType: 'session', targetId: sid.slice(0, 8), reason: 'إعادة تحقق أمني للعمليات الحساسة', actorId: acc.id, actorName: acc.name, actorIsOwner: !!acc.isOwner, ip, ua });
    return ok(res, { elevated: true, validUntil: new Date(fresh.elevatedUntil).toISOString(), csrf: security.csrfFor(sid) });
  }

  // POST /api/auth/password — تغيير كلمة المرور (عملية حساسة: تتطلب جلسة مرتفعة + سبباً، وتُبطل بقية الجلسات)
  if (p === '/api/auth/password' && req.method === 'POST') {
    if (!ctx.account) return fail(res, 401, 'unauthorized');
    const denied = ctx.requireSensitive();
    if (denied) return denied;
    const acc = ctx.account;
    if (!security.verifyPassword(body.currentPassword, acc.passwordSalt, acc.passwordHash)) return fail(res, 401, 'invalid_credentials');
    const np = String(body.newPassword || '');
    if (np.length < 10 || !/[A-Z]/.test(np) || !/[a-z]/.test(np) || !/[0-9]/.test(np)) return fail(res, 400, 'weak_password', { policy: '10+ أحرف مع حرف كبير وصغير ورقم على الأقل' });
    const { salt, hash } = security.hashPassword(np);
    const target = acc.isOwner ? store.data.owner : store.data.staff.find(x => x.id === acc.id);
    target.passwordSalt = salt; target.passwordHash = hash;
    security.revokeAccountSessions(acc.id);
    const ns = security.rotateSession(sid, { id: acc.id, isOwner: !!acc.isOwner, email: acc.email, name: acc.name, roles: acc.roles || [] });
    sessionCookie(res, ns.sid, cfg.SESSION_ABSOLUTE_HOURS * 3600000);
    store.save();
    audit({ action: 'auth.password_change', result: 'success', targetType: 'account', targetId: acc.id, targetName: acc.name, reason: body.reason, actorId: acc.id, actorName: acc.name, actorIsOwner: !!acc.isOwner, ip, ua, correlationId: ctx.correlationId });
    return ok(res, { ok: true, csrf: security.csrfFor(ns.sid), note: 'تم إبطال جميع الجلسات الأخرى لهذا الحساب' });
  }

  // GET /api/auth/dev-totp — تطوير فقط: يظهر الرمز الحالي (لا يعمل إلا بـDEV_TOTP_HELPER=true)
  if (p === '/api/auth/dev-totp' && req.method === 'GET') {
    if (!cfg.DEV_TOTP_HELPER) return fail(res, 404, 'not_found');
    const acc = findAccount(store, q.get('email'));
    if (!acc || !acc.mfaSecret) return fail(res, 404, 'not_found');
    return json(res, 200, { code: security.totpAt(acc.mfaSecret), dev: true, warning: 'DEV ONLY — لا تفعّل DEV_TOTP_HELPER في الإنتاج' });
  }

  return null;
};

function serverInfo() {
  return {
    adminDomain: cfg.ADMIN_DOMAIN, dataSource: cfg.AYZR_SUPPORT_API_URL ? 'upstream_live' : 'reference_store',
    upstream: cfg.AYZR_SUPPORT_API_URL ? { configured: true, url: cfg.AYZR_SUPPORT_API_URL } : { configured: false },
    devTotpHelper: cfg.DEV_TOTP_HELPER, elevationMinutes: cfg.ELEVATION_MINUTES,
  };
}

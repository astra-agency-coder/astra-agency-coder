'use strict';
/**
 * إدارة فريق الإدارة والأدوار: إنشاء/تعديل/تعطيل موظف، إدارة جلساته، إدارة الأدوار والصلاحيات على مستوى الإجراء.
 * قواعد صارمة: حساب المالك محمي نهائياً، ولا يمكن منح صلاحيات لا يمتلكها الفاعل نفسه (إلا للمالك).
 */
'use strict';

const security = require('../lib/security');
const { ok, fail, paginate } = require('../lib/http');
const { PERMISSIONS, hasPermission, OWNER_IMMUTABLE } = require('../lib/rbac');

function staffView(store, s) {
  const sessions = security.activeSessions().filter(x => x.accountId === s.id);
  return {
    id: s.id, name: s.name, email: s.email, status: s.status, roles: s.roles,
    extraPermissions: s.extraPermissions || [], revokedPermissions: s.revokedPermissions || [],
    mfaEnabled: !!s.mfaEnabled, createdAt: s.createdAt, lastLoginAt: s.lastLoginAt,
    activeSessions: sessions.length,
  };
}

// الفاعل لا يستطيع منح صلاحيات لا يمتلكها (الإلا: المالك)
function canGrantPermissions(account, store, requested) {
  if (account.isOwner) return true;
  const mine = new Set([...(account.roles || [])].flatMap(rid => (store.data.roles.find(r => r.id === rid)?.permissions || [])));
  (account.extraPermissions || []).forEach(p => mine.add(p));
  (account.revokedPermissions || []).forEach(p => mine.delete(p));
  return requested.every(p => mine.has(p));
}

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account } = ctx;

  // GET /api/staff
  if (p === '/api/staff' && req.method === 'GET') {
    const denied = requirePerms(['staff.read']); if (denied) return denied;
    let list = store.data.staff.slice();
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(x => x.name.includes(s) || x.email.includes(s));
    const role = q.get('role'); if (role && role !== 'all') list = list.filter(x => (x.roles || []).includes(role));
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(x => x.status === status);
    return ok(res, paginate(list.map(x => staffView(store, x)), q));
  }

  // POST /api/staff — إنشاء موظف (حساسة). فحوص النطاق الرخيصة قبل طلب إعادة التحقق (فشل سريع)
  if (p === '/api/staff' && req.method === 'POST') {
    const denied = requirePerms(['staff.write']); if (denied) return denied;
    if ((body.roles || []).includes('owner')) return fail(res, 400, 'owner_role_not_assignable');
    const grants = body.extraPermissions || [];
    if (!canGrantPermissions(account, store, grants)) return fail(res, 403, 'cannot_grant_permissions_you_do_not_have');
    if (!canGrantPermissions(account, store, (body.roles || []).flatMap(rid => (store.data.roles.find(r => r.id === rid)?.permissions || [])))) return fail(res, 403, 'cannot_grant_permissions_you_do_not_have');
    const sen = requireSensitive(); if (sen) return sen;
    const email = String(body.email || '').trim().toLowerCase();
    if (!email.includes('@')) return fail(res, 400, 'email_invalid');
    if (store.data.staff.some(x => x.email === email) || store.data.owner?.email === email) return fail(res, 409, 'email_exists');
    if (!body.password || String(body.password).length < 10) return fail(res, 400, 'weak_password', { policy: '10+ أحرف' });
    const { salt, hash } = security.hashPassword(String(body.password));
    const rec = {
      id: `emp-${Math.max(...store.data.staff.map(x => parseInt(x.id.replace('emp-', ''), 10) || 100, 100)) + 1}`,
      name: String(body.name || '').trim() || email.split('@')[0], email, status: 'active',
      passwordSalt: salt, passwordHash: hash, roles: body.roles || [],
      extraPermissions: grants, revokedPermissions: body.revokedPermissions || [],
      mfaEnabled: true, mfaSecret: security.newTotpSecret(), // MFA إلزامي لكل موظف إداري
      createdAt: new Date().toISOString(), lastLoginAt: null,
    };
    store.data.staff.push(rec); store.save();
    audit({ action: 'staff.create', result: 'success', targetType: 'staff', targetId: rec.id, targetName: rec.name, reason: body.reason, after: { email: rec.email, roles: rec.roles }, actorName: account.name, actorIsOwner: !!account.isOwner });
    // سر TOTP يعاد للمُنشئ مرة واحدة ليُسلّم للموظف (لا يعود ظاهراً من الواجهة)
    return ok(res, { staff: staffView(store, rec), mfaSetup: { secret: rec.mfaSecret, otpauth: security.otpauthUri(rec.email, rec.mfaSecret, 'AYZR Command Center') } });
  }

  const staffMatch = p.match(/^\/api\/staff\/([^/]+)(\/[a-z-]+)?$/);
  if (staffMatch) {
    const [, id, action] = staffMatch;
    const target = store.data.staff.find(x => x.id === id);
    const isOwnerTarget = store.data.owner?.id === id;

    if (req.method === 'GET' && !action) {
      const denied = requirePerms(['staff.read']); if (denied) return denied;
      if (!target && !isOwnerTarget) return fail(res, 404, 'staff_not_found');
      const rec = isOwnerTarget ? { ...store.data.owner, roles: ['owner'], status: store.data.owner.status } : target;
      return ok(res, { staff: staffView(store, rec), sessions: security.activeSessions().filter(x => x.accountId === rec.id).map(x => ({ sid: x.sid.slice(0, 8), ip: x.ip, ua: x.ua, createdAt: new Date(x.createdAt).toISOString(), lastSeen: new Date(x.lastSeen).toISOString(), elevated: x.elevatedUntil > Date.now() })), activity: audit.read({ actor: rec.name, limit: 20 }).items });
    }

    if (req.method === 'PATCH' && !action) {
      const denied = requirePerms(['staff.write']); if (denied) return denied;
      if (isOwnerTarget || target?.isOwner) return fail(res, 403, 'owner_account_immutable', { rule: OWNER_IMMUTABLE });
      const sen = requireSensitive(); if (sen) return sen;
      if (!target) return fail(res, 404, 'staff_not_found');
      const before = { name: target.name, roles: target.roles, status: target.status, extraPermissions: target.extraPermissions, revokedPermissions: target.revokedPermissions };
      const grants = body.extraPermissions !== undefined ? body.extraPermissions : target.extraPermissions || [];
      const revokes = body.revokedPermissions !== undefined ? body.revokedPermissions : target.revokedPermissions || [];
      if (!canGrantPermissions(account, store, grants)) return fail(res, 403, 'cannot_grant_permissions_you_do_not_have');
      if ((body.roles || []).includes('owner')) return fail(res, 400, 'owner_role_not_assignable');
      if (body.roles && !canGrantPermissions(account, store, body.roles.flatMap(rid => (store.data.roles.find(r => r.id === rid)?.permissions || [])))) return fail(res, 403, 'cannot_grant_permissions_you_do_not_have');
      if (body.name !== undefined) target.name = String(body.name).trim();
      if (body.roles !== undefined) target.roles = body.roles;
      if (body.status !== undefined) { if (!['active', 'disabled'].includes(body.status)) return fail(res, 400, 'status_invalid'); target.status = body.status; if (body.status === 'disabled') security.revokeAccountSessions(target.id); }
      target.extraPermissions = grants; target.revokedPermissions = revokes;
      if (body.revokeSessionsNow) security.revokeAccountSessions(target.id);
      store.save();
      audit({ action: 'staff.update', result: 'success', targetType: 'staff', targetId: target.id, targetName: target.name, reason: body.reason, before, after: { name: target.name, roles: target.roles, status: target.status, extraPermissions: grants, revokedPermissions: revokes }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { staff: staffView(store, target) });
    }

    if (req.method === 'POST' && action === '/terminate-sessions') {
      const denied = requirePerms(['staff.sessions']); if (denied) return denied;
      const sen = requireSensitive(); if (sen) return sen;
      if (isOwnerTarget || target?.isOwner) return fail(res, 403, 'owner_account_immutable');
      if (!target) return fail(res, 404, 'staff_not_found');
      const n = security.activeSessions().filter(x => x.accountId === target.id).length;
      security.revokeAccountSessions(target.id);
      audit({ action: 'staff.terminate_sessions', result: 'success', targetType: 'staff', targetId: target.id, targetName: target.name, reason: body.reason, before: { sessions: n }, after: { sessions: 0 }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { revoked: n });
    }

    if (req.method === 'POST' && action === '/rotate-mfa') {
      const denied = requirePerms(['staff.write']); if (denied) return denied;
      const sen = requireSensitive(); if (sen) return sen;
      if (isOwnerTarget || target?.isOwner) return fail(res, 403, 'owner_mfa_rotation_via_owner_flow');
      if (!target) return fail(res, 404, 'staff_not_found');
      const old = target.mfaSecret;
      target.mfaSecret = security.newTotpSecret();
      security.revokeAccountSessions(target.id); // يُلزم الموظف بإعادة المصادقة بالسر الجديد
      store.save();
      audit({ action: 'staff.rotate_mfa', result: 'success', targetType: 'staff', targetId: target.id, targetName: target.name, reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { mfaSetup: { secret: target.mfaSecret, otpauth: security.otpauthUri(target.email, target.mfaSecret, 'AYZR Command Center') }, note: `السر القديم ${old ? 'أُبطل' : 'غير موجود'} وجميع الجلسات أُبطلت` });
    }
  }

  // ---------- الأدوار ----------
  if (p === '/api/roles' && req.method === 'GET') {
    const denied = requirePerms(['staff.read', 'roles.manage']); if (denied) return denied;
    return ok(res, { permissions: PERMISSIONS, roles: store.data.roles.map(r => ({ id: r.id, nameAr: r.nameAr, builtin: !!r.builtin, permissions: r.permissions, membersCount: store.data.staff.filter(s => (s.roles || []).includes(r.id)).length })) });
  }

  if (p === '/api/roles' && req.method === 'POST') {
    const denied = requirePerms(['roles.manage']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const id = String(body.id || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!id) return fail(res, 400, 'id_required');
    if (store.data.roles.some(r => r.id === id)) return fail(res, 409, 'role_exists');
    if (id === 'owner') return fail(res, 400, 'owner_role_not_assignable');
    const perms = (body.permissions || []).filter(x => PERMISSIONS.includes(x));
    if (!canGrantPermissions(account, store, perms)) return fail(res, 403, 'cannot_grant_permissions_you_do_not_have');
    const rec = { id, nameAr: String(body.nameAr || id).trim(), builtin: false, permissions: perms };
    store.data.roles.push(rec); store.save();
    audit({ action: 'roles.create', result: 'success', targetType: 'role', targetId: id, reason: body.reason, after: rec, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { role: rec });
  }

  const roleMatch = p.match(/^\/api\/roles\/([^/]+)$/);
  if (roleMatch && req.method === 'PATCH') {
    const denied = requirePerms(['roles.manage']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const role = store.data.roles.find(r => r.id === roleMatch[1]);
    if (!role) return fail(res, 404, 'role_not_found');
    if (role.id === 'owner') return fail(res, 403, 'owner_role_immutable');
    const before = { nameAr: role.nameAr, permissions: role.permissions };
    if (body.permissions !== undefined) {
      const perms = body.permissions.filter(x => PERMISSIONS.includes(x));
      if (!canGrantPermissions(account, store, perms.filter(x => !before.permissions.includes(x)))) return fail(res, 403, 'cannot_grant_permissions_you_do_not_have');
      role.permissions = perms;
    }
    if (body.nameAr !== undefined) role.nameAr = String(body.nameAr).trim();
    if (body.archived !== undefined) role.archived = !!body.archived;
    store.save();
    // سحب الصلاحيات فوريًا: أي جلسة لحاملات الدور تُرفع صحتها عند الطلب القادم (الفحص لحظي في hasPermission)
    audit({ action: 'roles.update', result: 'success', targetType: 'role', targetId: role.id, reason: body.reason, before, after: { nameAr: role.nameAr, permissions: role.permissions, archived: !!role.archived }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { role });
  }

  return null;
};

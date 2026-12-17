'use strict';
/** أدوات مشتركة بين البوابات: سياق المستخدم من Access Token، حراس الأدوار، تغذية أحداث الإشعارات/WS. */
'use strict';

const sessions = require('../core/sessions');
const ws = require('../core/ws');
const { fail } = require('../core/http');

function authCtx(req, store) {
  const authed = sessions.authenticate(req.headers.authorization);
  if (!authed) return null;
  const u = store.data.users.find(x => x.id === authed.account.id) || null;
  return { ...authed, profile: u, isVip: (u?.tier === 'vip') };
}

function requireAuth(req, res, store) {
  const ctx = authCtx(req, store);
  if (!ctx) { fail(res, 401, 'unauthorized'); return null; }
  return ctx;
}

function requireRole(req, res, roles, store) {
  const ctx = requireAuth(req, res, store);
  if (!ctx) return null;
  if (!roles.includes(ctx.account.role)) { fail(res, 403, 'forbidden'); return null; }
  return ctx;
}

function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }
const nowIso = () => new Date().toISOString();

module.exports = { authCtx, requireAuth, requireRole, isObject, nowIso, ws };

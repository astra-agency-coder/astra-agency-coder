'use strict';
/**
 * إدارة المستخدمين: قوائم بترقيم وفلترة من الخادم، ملف تفصيلي بتبويبات، تعديل موثق، تعليق/استعادة، إنهاء جلسات المستخدم.
 * لا يُسمح بأي تعديل على السجلات المالية الأصلية للمستخدم (قراءة فقط). كل تعديل يسجل قبل/بعد + السبب + الفاعل.
 */
'use strict';

const { ok, fail, paginate } = require('../lib/http');
const { hasPermission } = require('../lib/rbac');
const upstream = require('../lib/upstream');

const DAY = 86400000;
const EDITABLE_USER_FIELDS = ['name', 'email', 'language', 'notificationsEnabled', 'country'];

function userView(store, u) {
  const subs = store.data.subscriptions.filter(s => s.userId === u.id);
  const active = subs.find(s => s.state === 'active');
  return {
    id: u.id, name: u.name, email: u.email, publicId: u.publicId, state: u.state, tier: u.tier,
    expiry: u.expiry, registeredAt: u.registeredAt, lastActivity: u.lastActivity,
    openTickets: store.data.tickets.filter(t => t.userId === u.id && t.status !== 'closed').length,
    hasActiveSub: !!active, activePlan: active?.plan || null, language: u.language, country: u.country,
    notificationsEnabled: u.notificationsEnabled,
  };
}

function userDetail(store, u, audit) {
  const subs = store.data.subscriptions.filter(s => s.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const txs = store.data.transactions.filter(t => t.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tickets = store.data.tickets.filter(t => t.userId === u.id);
  const recs = store.data.recommendations.filter(r => r.audience === 'vip' ? u.tier === 'vip' : true).slice(0, 20);
  const deliveries = store.data.notifications.deliveries.filter(d => d.userId === u.id);
  const auditEntries = audit.read({ target: u.id, limit: 30 }).items;
  const byCur = {};
  for (const t of txs.filter(x => x.status === 'completed')) {
    const k = `${t.type}:${t.currency}`;
    byCur[k] = byCur[k] || { type: t.type, currency: t.currency, total: 0, count: 0 };
    byCur[k].total = Math.round((byCur[k].total + t.amount) * 1e8) / 1e8; byCur[k].count++;
  }
  return {
    user: u,
    profile: { ...u },
    subscriptions: subs,
    payments: txs.filter(t => t.type === 'payment'),
    recharges: txs.filter(t => t.type === 'recharge'),
    financialTotals: Object.values(byCur), // لكل نوع/عملة على حدة — لا خلط
    tickets,
    recommendations: recs,
    notifications: deliveries,
    audit: auditEntries,
    security: {
      accountAgeDays: Math.floor((Date.now() - new Date(u.registeredAt)) / DAY),
      state: u.state,
      openIncidents: tickets.filter(t => ['new', 'open'].includes(t.status)).length,
      lastActivity: u.lastActivity,
    },
  };
}

module.exports = async (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account, sid } = ctx;
  const security = require('../lib/security');

  // GET /api/users — قائمة بفلترة وترقيم من الخادم
  if (p === '/api/users' && req.method === 'GET') {
    const denied = requirePerms(['users.read']); if (denied) return denied;
    let list = store.data.users;
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(u => [u.name, u.email, u.publicId, u.id].some(v => String(v).toLowerCase().includes(s)));
    const tier = q.get('tier'); if (tier && tier !== 'all') list = list.filter(u => u.tier === tier);
    const state = q.get('state');
    if (state && state !== 'all') {
      if (state === 'expiring7d') list = list.filter(u => u.tier !== 'free' && u.expiry && new Date(u.expiry) - Date.now() < 7 * DAY && new Date(u.expiry) > Date.now());
      else if (state === 'expired') list = list.filter(u => u.tier !== 'free' && u.expiry && new Date(u.expiry) <= Date.now());
      else list = list.filter(u => u.state === state);
    }
    audit({ action: 'users.list', result: 'success', targetType: 'users', reason: `q=${s || '-'} tier=${tier || 'all'} state=${state || 'all'}` });
    return ok(res, paginate(list.map(u => userView(store, u)), q));
  }

  // GET /api/users/:id — الملف التفصيلي الكامل
  if (p.startsWith('/api/users/') && req.method === 'GET') {
    const denied = requirePerms(['users.read']); if (denied) return denied;
    const id = p.split('/')[3];
    const u = store.data.users.find(x => x.id === id);
    if (!u) return fail(res, 404, 'user_not_found');
    audit({ action: 'users.view_details', result: 'success', targetType: 'user', targetId: u.id, targetName: u.name, reason: 'فتح ملف مستخدم' });
    return ok(res, userDetail(store, u, audit));
  }

  // PATCH /api/users/:id — تعديل الحقول المسموحة فقط (سبب إلزامي + تدقيق قبل/بعد)
  if (p.startsWith('/api/users/') && req.method === 'PATCH') {
    const denied = requirePerms(['users.write']); if (denied) return denied;
    const id = p.split('/')[3];
    const u = store.data.users.find(x => x.id === id);
    if (!u) return fail(res, 404, 'user_not_found');
    if (!body.reason || String(body.reason).trim().length < 10) return fail(res, 400, 'reason_required', { minReasonLength: 10 });
    const changes = body.changes || {};
    const before = {}, after = {};
    for (const [k, v] of Object.entries(changes)) {
      if (!EDITABLE_USER_FIELDS.includes(k)) return fail(res, 400, 'field_not_editable', { field: k, allowed: EDITABLE_USER_FIELDS });
      before[k] = u[k]; after[k] = v; u[k] = v;
    }
    if (!Object.keys(after).length) return fail(res, 400, 'no_changes');
    store.save();
    audit({ action: 'users.update', result: 'success', targetType: 'user', targetId: u.id, targetName: u.name, reason: body.reason, before, after, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { user: userView(store, u), before, after });
  }

  // POST /api/users/:id/suspend | restore — عملية حساسة (إعادة تحقق + سبب)
  const suspendMatch = p.match(/^\/api\/users\/([^/]+)\/(suspend|restore)$/);
  if (suspendMatch && req.method === 'POST') {
    const denied = requirePerms(['users.suspend']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const u = store.data.users.find(x => x.id === suspendMatch[1]);
    if (!u) return fail(res, 404, 'user_not_found');
    const before = u.state;
    u.state = suspendMatch[2] === 'suspend' ? 'suspended' : 'active';
    store.save();
    audit({ action: `users.${suspendMatch[2]}`, result: 'success', targetType: 'user', targetId: u.id, targetName: u.name, reason: body.reason, before, after: u.state, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { user: userView(store, u), before, after: u.state });
  }

  // POST /api/users/:id/terminate-sessions — يتطلب نقطة نهاية في Backend المستخدمين (موثقة في API_INTEGRATION_AR.md)
  const termMatch = p.match(/^\/api\/users\/([^/]+)\/terminate-sessions$/);
  if (termMatch && req.method === 'POST') {
    const denied = requirePerms(['users.sessions']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const u = store.data.users.find(x => x.id === termMatch[1]);
    if (!u) return fail(res, 404, 'user_not_found');
    // في البيئة المرجعية لا توجد جلسات مستخدم محلياً؛ الإجراء يُوثق ويُرفض بأمانة حتى يتوفر مسار Backend
    if (!upstream.upstreamConfigured()) {
      audit({ action: 'users.terminate_sessions', result: 'blocked_missing_upstream', targetType: 'user', targetId: u.id, targetName: u.name, reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
      return fail(res, 501, 'backend_endpoint_missing', { required: `POST /staff/users/${u.id}/sessions/terminate على Backend المستخدمين` });
    }
    const r = await upstream.fetchUpstream(`/staff/users/${u.id}/sessions/terminate`);
    audit({ action: 'users.terminate_sessions', result: r ? 'success' : 'upstream_failed', targetType: 'user', targetId: u.id, targetName: u.name, reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
    return r ? ok(res, { ok: true }) : fail(res, 502, 'upstream_failed');
  }

  return null;
};

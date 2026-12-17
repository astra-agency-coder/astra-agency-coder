'use strict';
/**
 * بوابة AYZR Command Center — العقد الحرفي للوحة المالك (ayzr_command_center/web):
 * /api/auth/login (خطوتان + MFA) بجلسة كوكي HttpOnly/SameSite=Strict + CSRF + Origin
 * overview/search/quick-actions • users • plans/subscriptions • finance+ledger+providers
 * support • analysts/recommendations • mcp • market • notifications • content • apps/flags
 * staff/roles • security/audit • settings • operations
 * الصلاحيات بنفس أسماء صلاحيات اللوحة (users.read…) — owner يتجاوز الفحص لا الحماية.
 * حساب المالك والموظفون من الحسابات المركزية (accounts) — هوية واحدة للمنظومة كلها.
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config');
const { ok, fail, paginate, json, parseCookies, clientIp } = require('../core/http');
const rl = require('../core/ratelimit');
const cryptoCore = require('../core/crypto');
const sessions = require('../core/sessions');
const { nowIso } = require('./common');

const DAY = 86400000;
const mfaTickets = new Map(); const MFA_TTL = 5 * 60000;
const adminSessions = new Map(); // sid → {accountId, csrf, elevatedUntil, ip, ua, createdAt, lastSeen}

// صلاحيات اللوحة حسب مستوى الموظف (نفس أسماء الصلاحيات في Command Center)
function adminPerms(account) {
  if (account.role === 'owner') return ['*'];
  const lvl = account.staffLevel || 'agent';
  const read = ['overview.view', 'analytics.view', 'users.read', 'subscriptions.view', 'financial.view', 'ledger.view', 'tickets.view', 'reports.view', 'analysts.read', 'recommendations.read', 'mcp.read', 'market.read', 'content.read', 'apps.read', 'staff.read', 'security.read', 'audit.view', 'settings.read', 'ops.read', 'notifications.send', 'search.global'];
  const lvlMap = {
    manager: [...read, 'users.write', 'users.suspend', 'users.sessions', 'subscriptions.activate_pro', 'subscriptions.activate_vip', 'subscriptions.suspend', 'subscriptions.manual', 'financial.verify', 'financial.export', 'financial.providers', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes', 'reports.export', 'analysts.write', 'recommendations.write', 'mcp.tokens', 'mcp.clients', 'mcp.limits', 'market.ops', 'notifications.templates', 'content.write', 'apps.write', 'apps.flags', 'staff.write', 'staff.sessions', 'roles.manage', 'security.policies', 'audit.export', 'settings.write', 'ops.backups', 'ops.maintenance', 'translations.manage', 'translations.review'],
    operator: [...read, 'users.write', 'subscriptions.activate_pro', 'subscriptions.activate_vip', 'subscriptions.suspend', 'financial.verify', 'financial.export', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes', 'recommendations.read'],
    agent: ['overview.view', 'users.read', 'subscriptions.view', 'tickets.view', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes'],
    auditor: [...read, 'audit.export'],
  };
  return lvlMap[lvl] || lvlMap.agent;
}

function hasPerm(account, perm) {
  const perms = adminPerms(account);
  return perms.includes('*') || perms.includes(perm);
}
function ccAccount(store, acc) {
  const perms = adminPerms(acc);
  return { id: acc.id, isOwner: acc.role === 'owner', name: acc.displayName, email: acc.recoveryEmail, roles: acc.role === 'owner' ? ['owner'] : [acc.staffLevel || 'agent'], permissions: perms, mfaEnabled: !!acc.mfaSecret };
}

const EDITABLE_USER_FIELDS = ['name', 'email', 'language', 'notificationsEnabled', 'country'];

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, ledger, body, notify, ws } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';
  const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
  const cookies = parseCookies(req);
  const sid = cookies.ayzrcc_sid || null;

  // ---- جلسة اللوحة ----
  let sess = sid ? adminSessions.get(sid) : null;
  if (sess && (Date.now() - sess.lastSeen > 30 * 60000 || Date.now() - sess.createdAt > 12 * 3600000)) { adminSessions.delete(sid); sess = null; }
  let account = null;
  if (sess) {
    account = store.data.accounts.find(a => a.id === sess.accountId && a.status === 'active');
    if (!account) { adminSessions.delete(sid); sess = null; }
    else sess.lastSeen = Date.now();
  }

  // CSRF + Origin لكل طلب مغيّر (عدا ما قبل الجلسة)
  const PRE_AUTH = ['/api/auth/login', '/api/auth/mfa'];
  if (p.startsWith('/api/') && mutating && !PRE_AUTH.includes(p)) {
    const origin = req.headers.origin || '';
    if (origin && !origin.startsWith(`http://${cfg.HOST}:${cfg.PORT}`) && !origin.startsWith(`https://admin.ayzr.com`)) return fail(res, 403, 'origin_rejected');
    if (!sess || !req.headers['x-csrf-token'] || req.headers['x-csrf-token'] !== sess.csrf) return fail(res, 403, 'csrf_required');
  }

  const requirePerms = (perms) => {
    if (!account) return fail(res, 401, 'unauthorized');
    if (!perms.some(x => hasPerm(account, x))) {
      audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'permission.denied', targetType: 'permission', targetId: perms.join('|'), result: 'denied', ip, ua, app: 'admin' });
      return fail(res, 403, 'forbidden', { required: perms });
    }
    return null;
  };
  const requireSensitive = () => {
    if (!account) return fail(res, 401, 'unauthorized');
    if (!sess.elevatedUntil || sess.elevatedUntil < Date.now()) return fail(res, 428, 'reauth_required', { elevationMinutes: 5 });
    if (mutating && (!body.reason || String(body.reason).trim().length < 10)) return fail(res, 400, 'reason_required', { minReasonLength: 10 });
    return null;
  };

  // ---------------- المصادقة (خطوتان + MFA إلزامي) ----------------
  if (p === '/api/auth/login' && req.method === 'POST') {
    if (!rl.rateLimit(`adminlogin:${ip}`, 20, 60000)) return fail(res, 429, 'rate_limited');
    const locked = rl.isLocked('adminlogin', body.email, ip);
    if (locked) return fail(res, 429, 'login_locked');
    const acc = store.data.accounts.find(a => a.recoveryEmail === String(body.email || '').toLowerCase() && ['owner', 'staff'].includes(a.role) && a.status === 'active');
    if (!acc || !cryptoCore.verifyPassword(body.password, acc.passwordSalt, acc.passwordHash)) {
      rl.recordFail('adminlogin', body.email, ip, 5, 15 * 60000);
      audit({ actorName: String(body.email || '').slice(0, 40), action: 'auth.login', targetType: 'account', result: 'denied', reason: 'بيانات دخول إدارية غير صحيحة', ip, ua, app: 'admin' });
      return fail(res, 401, 'invalid_credentials');
    }
    const ticket = crypto.randomBytes(12).toString('hex');
    mfaTickets.set(ticket, { accountId: acc.id, at: Date.now() });
    for (const [t, v] of [...mfaTickets]) if (Date.now() - v.at > MFA_TTL) mfaTickets.delete(t);
    return ok(res, { mfaRequired: true, mfaTicket: ticket });
  }
  if (p === '/api/auth/mfa' && req.method === 'POST') {
    const rec = mfaTickets.get(String(body.mfaTicket || ''));
    if (!rec || Date.now() - rec.at > MFA_TTL) return fail(res, 401, 'invalid_mfa_ticket');
    const acc = store.data.accounts.find(a => a.id === rec.accountId && a.status === 'active');
    if (!acc?.mfaSecret || !cryptoCore.verifyTotp(acc.mfaSecret, body.code)) {
      audit({ actorName: acc?.username || '?', action: 'auth.mfa', targetType: 'account', targetId: acc?.id, result: 'denied', reason: 'رمز MFA غير صحيح', ip, ua, app: 'admin' });
      return fail(res, 401, 'invalid_mfa_code');
    }
    mfaTickets.delete(body.mfaTicket);
    rl.clearFails('adminlogin', acc.recoveryEmail, ip);
    const newSid = crypto.randomBytes(24).toString('hex');
    adminSessions.set(newSid, { accountId: acc.id, csrf: crypto.randomBytes(24).toString('hex'), elevatedUntil: 0, ip, ua: ua.slice(0, 120), createdAt: Date.now(), lastSeen: Date.now() });
    res.setHeader('Set-Cookie', `ayzrcc_sid=${newSid}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${12 * 3600}`);
    store.data.loginHistory.unshift({ id: store.nextId('lh', 3), at: nowIso(), email: acc.recoveryEmail, name: acc.displayName, result: 'success', ip, device: ua.slice(0, 60), mfa: true });
    store.save();
    audit({ actorType: 'admin', actorId: acc.id, actorName: acc.username, action: 'auth.login', targetType: 'account', targetId: acc.id, reason: acc.role === 'owner' ? 'دخول المالك مع MFA' : 'دخول إداري مع MFA', ip, ua, app: 'admin' });
    return json(res, 200, {
      account: ccAccount(store, acc), csrf: adminSessions.get(newSid).csrf,
      serverInfo: { adminDomain: 'admin.ayzr.com', dataSource: 'central_backend', upstream: { configured: true, url: 'central' }, elevationMinutes: 5 },
    });
  }
  if (p === '/api/auth/me' && req.method === 'GET') {
    if (!account) return fail(res, 401, 'unauthorized');
    return ok(res, { account: ccAccount(store, account), csrf: sess.csrf, elevated: !!(sess.elevatedUntil > Date.now()), serverInfo: { adminDomain: 'admin.ayzr.com', dataSource: 'central_backend' } });
  }
  if (p === '/api/auth/logout' && req.method === 'POST') {
    if (account) audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'auth.logout', targetType: 'session', targetId: sid?.slice(0, 8), ip, ua, app: 'admin' });
    if (sid) adminSessions.delete(sid);
    res.setHeader('Set-Cookie', 'ayzrcc_sid=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
    return ok(res, { ok: true });
  }
  if (p === '/api/auth/elevate' && req.method === 'POST') {
    if (!account) return fail(res, 401, 'unauthorized');
    if (!cryptoCore.verifyPassword(body.password, account.passwordSalt, account.passwordHash)) return fail(res, 401, 'invalid_credentials');
    if (!account.mfaSecret || !cryptoCore.verifyTotp(account.mfaSecret, body.code)) return fail(res, 401, 'invalid_mfa_code');
    sess.elevatedUntil = Date.now() + 5 * 60000;
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'auth.elevate', targetType: 'session', targetId: sid.slice(0, 8), reason: 'إعادة تحقق أمني للعمليات الحساسة', ip, ua, app: 'admin' });
    return ok(res, { elevated: true, validUntil: new Date(sess.elevatedUntil).toISOString(), csrf: sess.csrf });
  }

  if (!account) return p.startsWith('/api/') ? fail(res, 401, 'unauthorized') : null;

  // ---------------- Overview / بحث / إجراءات سريعة ----------------
  if (p === '/api/overview/dashboard' && req.method === 'GET') {
    const users = store.data.users, subs = store.data.subscriptions, txs = store.data.transactions, tickets = store.data.tickets, recs = store.data.recommendations;
    const monthAgo = new Date(Date.now() - 30 * DAY).toISOString();
    const byCur = {};
    for (const t of txs.filter(x => x.type === 'payment' && x.status === 'completed')) {
      byCur[t.currency] = byCur[t.currency] || { currency: t.currency, total: 0, count: 0 };
      byCur[t.currency].total = Math.round((byCur[t.currency].total + t.amount) * 1e8) / 1e8; byCur[t.currency].count++;
    }
    return ok(res, {
      stats: {
        users: { total: users.length, active: users.filter(u => u.state === 'active').length, newLast30d: users.filter(u => u.registeredAt >= monthAgo).length, suspended: users.filter(u => u.state === 'suspended').length, banned: users.filter(u => u.state === 'banned').length, free: users.filter(u => u.tier === 'free').length, pro: users.filter(u => u.tier === 'pro').length, vip: users.filter(u => u.tier === 'vip').length },
        subscriptions: { active: subs.filter(s => s.state === 'active').length, expired: subs.filter(s => s.state === 'expired').length, suspended: subs.filter(s => s.state === 'suspended').length, cancelled: subs.filter(s => s.state === 'cancelled').length, expiring7d: subs.filter(s => s.state === 'active' && s.expiry && new Date(s.expiry) - Date.now() < 7 * DAY && new Date(s.expiry) > Date.now()).length, byPlan: ['pro', 'vip'].map(pl => ({ plan: pl === 'vip' ? 'VIP GOLD' : 'PRO', count: subs.filter(s => s.state === 'active' && s.plan === pl).length })) },
        finance: { paymentsCompleted: txs.filter(t => t.type === 'payment' && t.status === 'completed').length, paymentsPending: txs.filter(t => t.type === 'payment' && t.status === 'pending').length, paymentsFailed: txs.filter(t => t.type === 'payment' && t.status === 'failed').length, rechargesCompleted: txs.filter(t => t.type === 'recharge' && t.status === 'completed').length, rechargesPending: txs.filter(t => t.type === 'recharge' && t.status === 'pending').length, completedByCurrency: Object.values(byCur), rechargeByCurrency: [], pendingByCurrency: [], subscriptionLinkedCount: txs.filter(t => t.subscriptionId).length },
        support: { ticketsOpen: tickets.filter(t => ['new', 'open'].includes(t.status)).length, ticketsWaitingStaff: tickets.filter(t => t.status === 'waiting_staff').length, ticketsNewConversations: tickets.filter(t => t.status === 'new').length, ticketsClosed: tickets.filter(t => t.status === 'closed').length, slaBreached: tickets.filter(t => ['new', 'open'].includes(t.status) && Date.now() - new Date(t.createdAt) > 8 * 3600000).length },
        staff: { analysts: store.data.accounts.filter(a => a.role === 'analyst' && a.status === 'active').length, analystsTotal: store.data.accounts.filter(a => a.role === 'analyst').length, supportAgents: store.data.accounts.filter(a => a.role === 'staff' && a.status === 'active').length },
        recommendations: { active: recs.filter(r => r.status === 'active').length, total: recs.length },
        mcp: { activeConnections: store.data.mcp.clients.filter(c => c.status === 'connected').length, clientsTotal: store.data.mcp.clients.length, activeTokens: store.data.mcp.tokens.filter(t => t.status === 'active').length, requestsToday: store.data.mcp.tokens.reduce((a, t) => a + (t.usageToday || 0), 0), errors24h: store.data.mcp.logs.filter(l => !l.ok && Date.now() - new Date(l.at) < DAY).length },
      },
      charts: {
        usersGrowth: monthsGrowth(users), subscriptionDistribution: ['free', 'pro', 'vip'].map(k => ({ label: k.toUpperCase(), value: users.filter(u => u.tier === k).length })),
        paymentsByCurrency: payByMonth(txs), recommendationsByStatus: ['active', 'tp3', 'sl', 'closed'].map(s => ({ label: s, value: recs.filter(r => r.status === s).length })),
        ticketsByStatus: ['new', 'open', 'waiting_staff', 'waiting_user', 'closed'].map(s => ({ label: s, value: tickets.filter(t => t.status === s).length })),
        mcpUsageByHour: Array.from({ length: 24 }, (_, h) => ({ label: `${String(h).padStart(2, '0')}:00`, value: store.data.mcp.logs.filter(l => new Date(l.at).getHours() === h).length })),
        marketSync: [],
      }, generatedAt: nowIso(),
    });
  }
  function monthsGrowth(users) {
    const out = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
      const start = d.getTime(), label = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const end = new Date(start); end.setMonth(end.getMonth() + 1);
      out.push({ label, newUsers: users.filter(u => u.registeredAt >= new Date(start).toISOString() && u.registeredAt < end.toISOString()).length, cumulative: users.filter(u => u.registeredAt < end.toISOString()).length });
    }
    return out;
  }
  function payByMonth(txs) {
    const out = {};
    for (const t of txs.filter(x => x.type === 'payment' && x.status === 'completed')) {
      const d = new Date(t.createdAt), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      out[t.currency] = out[t.currency] || {}; out[t.currency][k] = Math.round(((out[t.currency][k] || 0) + t.amount) * 1e8) / 1e8;
    }
    return out;
  }
  if (p === '/api/overview/services' && req.method === 'GET') {
    return ok(res, {
      services: [
        { id: 'api', nameAr: 'الـAPI المركزي للمنظومة', status: 'operational', detail: 'Central Backend — بوابة واحدة للتطبيقات الأربعة' },
        { id: 'db', nameAr: 'قاعدة البيانات', status: 'operational', detail: 'المخزن المركزي سليم' },
        { id: 'mcp', nameAr: 'خادم MCP', status: store.data.mcp.clients.some(c => c.status === 'connected') ? 'operational' : 'degraded', detail: `${store.data.mcp.clients.filter(c => c.status === 'connected').length} عميل متصل` },
        { id: 'notifications', nameAr: 'محرك الإشعارات', status: 'operational', detail: notify.isProviderConfigured() ? 'مزود Push مهيأ' : 'بلا مزود Push مهيأ — التسليم موثق بأمانة' },
        { id: 'jobs', nameAr: 'العاملون الخلفيون', status: 'operational', detail: 'Notification Worker يعمل' },
      ], incidents: store.data.incidents.slice(0, 5),
    });
  }
  if (p === '/api/overview/activity' && req.method === 'GET') {
    const recentAudit = audit.read({ limit: 10 }).items.map(a => ({ id: `aud-${a.seq}`, kind: 'audit', text: `${a.action} — ${a.actorName || 'النظام'}`, at: a.at, result: a.result }));
    return ok(res, { items: [...store.data.activity.slice(0, parseInt(q.get('limit') || '15', 10)), ...recentAudit].sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 15) });
  }
  if (p === '/api/overview/quick-actions' && req.method === 'GET') {
    const acts = [
      { id: 'find_user', titleAr: 'البحث عن مستخدم', permission: 'users.read', target: 'users', icon: 'user' },
      { id: 'activate_sub', titleAr: 'تفعيل اشتراك يدوي', permission: 'subscriptions.activate_pro', target: 'subscriptions/activate', icon: 'sub', sensitive: true },
      { id: 'suspend_sub', titleAr: 'إيقاف اشتراك', permission: 'subscriptions.suspend', target: 'subscriptions', icon: 'sub', sensitive: true },
      { id: 'review_tx', titleAr: 'مراجعة معاملة', permission: 'financial.view', target: 'finance', icon: 'money' },
      { id: 'verify_pending', titleAr: 'تحقق تعبئة معلقة', permission: 'financial.verify', target: 'finance/verify', icon: 'money', sensitive: true },
      { id: 'open_ticket', titleAr: 'مراجعة تذكرة', permission: 'tickets.view', target: 'support', icon: 'ticket' },
      { id: 'security_review', titleAr: 'مراجعة تنبيه أمني', permission: 'security.read', target: 'security', icon: 'shield' },
      { id: 'mcp_status', titleAr: 'حالة MCP', permission: 'mcp.read', target: 'mcp', icon: 'plug' },
      { id: 'services_health', titleAr: 'صحة الخدمات', permission: 'ops.read', target: 'operations', icon: 'pulse' },
      { id: 'finance_reports', titleAr: 'التقارير المالية', permission: 'reports.view', target: 'finance/reports', icon: 'chart' },
    ].filter(a => hasPerm(account, a.permission));
    return ok(res, { actions: acts });
  }
  if (p === '/api/search' && req.method === 'GET') {
    const term = String(q.get('q') || '').trim().toLowerCase();
    if (term.length < 2) return fail(res, 400, 'query_too_short');
    const m = (v) => v && String(v).toLowerCase().includes(term);
    const groups = [];
    const add = (type, perm, items) => { if (items.length && hasPerm(account, perm)) groups.push({ type, count: items.length, items: items.slice(0, 8) }); };
    add('users', 'users.read', store.data.users.filter(u => [u.name, u.email, u.publicId, u.id].some(v => m(v))).map(u => ({ id: u.id, title: u.name, sub: `${u.publicId} • ${u.email}`, tier: u.tier, state: u.state })));
    add('staff', 'staff.read', store.data.accounts.filter(a => ['staff', 'owner'].includes(a.role) && (m(a.displayName) || m(a.recoveryEmail))).map(a => ({ id: a.id, title: a.displayName, sub: a.recoveryEmail, roles: [a.staffLevel || 'staff'], state: a.status })));
    add('analysts', 'analysts.read', store.data.accounts.filter(a => a.role === 'analyst' && (m(a.displayName) || m(a.recoveryEmail))).map(a => ({ id: a.id, title: a.displayName, sub: a.recoveryEmail, state: a.status })));
    add('tickets', 'tickets.view', store.data.tickets.filter(t => m(t.id) || m(t.subject)).map(t => ({ id: t.id, title: t.subject, sub: `${t.id} • ${t.status}` })));
    add('subscriptions', 'subscriptions.view', store.data.subscriptions.filter(s => m(s.id) || m(store.data.users.find(u => u.id === s.userId)?.name)).map(s => ({ id: s.id, title: `${s.plan} — ${store.data.users.find(u => u.id === s.userId)?.name || s.userId}`, sub: `${s.id} • ${s.state}` })));
    add('transactions', 'financial.view', store.data.transactions.filter(t => m(t.id) || m(t.txid)).map(t => ({ id: t.id, title: `${t.type} ${t.amount} ${t.currency}`, sub: `${t.id} • ${t.status}` })));
    add('recommendations', 'recommendations.read', store.data.recommendations.filter(r => m(r.id) || m(r.symbol)).map(r => ({ id: r.id, title: `${r.direction} ${r.symbol} @ ${r.entry}`, sub: `${r.id} • ${r.status}` })));
    add('tokens', 'mcp.tokens', store.data.mcp.tokens.filter(t => m(t.name) || m(t.prefix)).map(t => ({ id: t.id, title: t.name, sub: `${t.prefix}••• • ${t.status}` })));
    add('audit', 'audit.view', audit.read({ target: term, limit: 6 }).items.map(a => ({ id: String(a.seq), title: a.action, sub: `${a.actorName || 'النظام'} • ${a.at}` })));
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'search.global', targetType: 'search', targetId: term.slice(0, 40), app: 'admin' });
    return ok(res, { groups, total: groups.reduce((a, g) => a + g.count, 0) });
  }

  // ---------------- المستخدمون ----------------
  if (p === '/api/users' && req.method === 'GET') {
    const denied = requirePerms(['users.read']); if (denied) return denied;
    let list = store.data.users.slice();
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(u => [u.name, u.email, u.publicId, u.id].some(v => String(v || '').toLowerCase().includes(s)));
    const tier = q.get('tier'); if (tier && tier !== 'all') list = list.filter(u => u.tier === tier);
    const state = q.get('state'); if (state && state !== 'all') list = list.filter(u => u.state === state);
    const page = paginate(list, q, 15);
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'users.list', targetType: 'users', reason: `q=${s || '-'} tier=${tier || 'all'} state=${state || 'all'}`, ip, ua, app: 'admin' });
    return ok(res, { items: page.items.map(u => ({ id: u.id, name: u.name, email: u.email, publicId: u.publicId, state: u.state, tier: u.tier, expiry: u.expiry, registeredAt: u.registeredAt, lastActivity: u.lastActivity, openTickets: store.data.tickets.filter(t => t.userId === u.id && t.status !== 'closed').length, hasActiveSub: store.data.subscriptions.some(s2 => s2.userId === u.id && s2.state === 'active'), activePlan: store.data.subscriptions.find(s2 => s2.userId === u.id && s2.state === 'active')?.plan || null, language: u.language, country: u.country, notificationsEnabled: u.notificationsEnabled })), page: page.page, pageSize: page.pageSize, total: page.total, totalPages: page.totalPages });
  }
  const userIdMatch = p.match(/^\/api\/users\/([^/]+)$/);
  if (userIdMatch && req.method === 'GET') {
    const denied = requirePerms(['users.read']); if (denied) return denied;
    const u = store.data.users.find(x => x.id === userIdMatch[1]);
    if (!u) return fail(res, 404, 'user_not_found');
    const txs = store.data.transactions.filter(t => t.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const subs = store.data.subscriptions.filter(s => s.userId === u.id);
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'users.view_details', targetType: 'user', targetId: u.id, targetName: u.name, ip, ua, app: 'admin' });
    return ok(res, {
      user: u, profile: { ...u },
      subscriptions: subs,
      payments: txs.filter(t => t.type === 'payment'), recharges: txs.filter(t => t.type === 'recharge'),
      financialTotals: Object.values(txs.filter(x => x.status === 'completed').reduce((acc, t) => { const k = `${t.type}:${t.currency}`; acc[k] = acc[k] || { type: t.type, currency: t.currency, total: 0, count: 0 }; acc[k].total = Math.round((acc[k].total + t.amount) * 1e8) / 1e8; acc[k].count++; return acc; }, {})),
      tickets: store.data.tickets.filter(t => t.userId === u.id),
      recommendations: store.data.recommendations.filter(r => r.audience === 'vip' ? u.tier === 'vip' : true).slice(0, 20),
      notifications: store.data.notifications.filter(n => n.userId === u.id).slice(0, 20),
      audit: audit.read({ target: u.id, limit: 30 }).items,
      security: { accountAgeDays: Math.floor((Date.now() - new Date(u.registeredAt)) / DAY), state: u.state, openIncidents: store.data.tickets.filter(t => t.userId === u.id && ['new', 'open'].includes(t.status)).length, lastActivity: u.lastActivity },
      devices: sessions.activeSessions(u.id).map(s => ({ sid: s.id.slice(0, 8), platform: s.platform, ip: s.ip, ua: s.ua, createdAt: s.createdAt, lastRefresh: s.lastRefresh })),
    });
  }
  if (userIdMatch && req.method === 'PATCH') {
    const denied = requirePerms(['users.write']); if (denied) return denied;
    const u = store.data.users.find(x => x.id === userIdMatch[1]);
    if (!u) return fail(res, 404, 'user_not_found');
    if (!body.reason || String(body.reason).trim().length < 10) return fail(res, 400, 'reason_required');
    const before = {}, after = {};
    for (const [k, v] of Object.entries(body.changes || {})) {
      if (!EDITABLE_USER_FIELDS.includes(k)) return fail(res, 400, 'field_not_editable', { field: k, allowed: EDITABLE_USER_FIELDS });
      before[k] = u[k]; after[k] = v; u[k] = v;
    }
    if (!Object.keys(after).length) return fail(res, 400, 'no_changes');
    store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'users.update', targetType: 'user', targetId: u.id, targetName: u.name, reason: body.reason, before, after, ip, ua, app: 'admin' });
    return ok(res, { user: u, before, after });
  }
  const userStateMatch = p.match(/^\/api\/users\/([^/]+)\/(suspend|restore)$/);
  if (userStateMatch && req.method === 'POST') {
    const denied = requirePerms(['users.suspend']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const u = store.data.users.find(x => x.id === userStateMatch[1]);
    if (!u) return fail(res, 404, 'user_not_found');
    const before = u.state;
    u.state = userStateMatch[2] === 'suspend' ? 'suspended' : 'active';
    if (u.state === 'suspended') sessions.revokeAccountSessions(u.id);
    store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: `users.${userStateMatch[2]}`, targetType: 'user', targetId: u.id, targetName: u.name, reason: body.reason, before, after: u.state, ip, ua, app: 'admin' });
    return ok(res, { user: u, before, after: u.state });
  }
  const userTermMatch = p.match(/^\/api\/users\/([^/]+)\/terminate-sessions$/);
  if (userTermMatch && req.method === 'POST') {
    const denied = requirePerms(['users.sessions']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const u = store.data.users.find(x => x.id === userTermMatch[1]);
    if (!u) return fail(res, 404, 'user_not_found');
    const n = sessions.revokeAccountSessions(u.id);
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'users.terminate_sessions', targetType: 'user', targetId: u.id, targetName: u.name, reason: body.reason, before: { sessions: n }, after: { sessions: 0 }, ip, ua, app: 'admin' });
    return ok(res, { ok: true, revoked: n });
  }

  return null; // بقية المسارات الإدارية في الجزء الثاني (admin2.js) لنفس ctx
};
module.exports.adminPerms = adminPerms;
module.exports.ccAccount = ccAccount;
module.exports.adminSessions = adminSessions;

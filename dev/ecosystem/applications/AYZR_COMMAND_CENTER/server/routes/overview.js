'use strict';
/**
 * مسارات Overview: لوحة القيادة التنفيذية، التحليلات، النشاط الحي، حالة الخدمات، البحث الشامل، الإجراءات السريعة.
 * كل رقم محسوب من البيانات الفعلية للمخزن المرجعي أو من الـBackend المربوط — لا أرقام ثابتة.
 * المبالغ المالية تُعرض لكل عملة على حدة ولا تُجمع بين عملات أبداً (قرار معتمد).
 */
'use strict';

const { ok, fail, paginate } = require('../lib/http');
const { hasPermission } = require('../lib/rbac');
const upstream = require('../lib/upstream');

const DAY = 86400000;
const now = () => Date.now();

function currencyTotals(txs, type, statuses) {
  const byCur = {};
  for (const t of txs) {
    if (t.type !== type || !statuses.includes(t.status)) continue;
    byCur[t.currency] = byCur[t.currency] || { currency: t.currency, total: 0, count: 0 };
    byCur[t.currency].total = Math.round((byCur[t.currency].total + t.amount) * 1e8) / 1e8;
    byCur[t.currency].count++;
  }
  return Object.values(byCur);
}

function dashboardStats(store) {
  const users = store.data.users, subs = store.data.subscriptions, txs = store.data.transactions;
  const tickets = store.data.tickets, recs = store.data.recommendations, mcp = store.data.mcp;
  const monthAgo = iso(now() - 30 * DAY);
  return {
    users: {
      total: users.length,
      active: users.filter(u => u.state === 'active').length,
      newLast30d: users.filter(u => u.registeredAt >= monthAgo).length,
      suspended: users.filter(u => u.state === 'suspended').length,
      banned: users.filter(u => u.state === 'banned').length,
      free: users.filter(u => u.tier === 'free').length,
      pro: users.filter(u => u.tier === 'pro').length,
      vip: users.filter(u => u.tier === 'vip').length,
    },
    subscriptions: {
      active: subs.filter(s => s.state === 'active').length,
      expired: subs.filter(s => s.state === 'expired').length,
      suspended: subs.filter(s => s.state === 'suspended').length,
      cancelled: subs.filter(s => s.state === 'cancelled').length,
      expiring7d: subs.filter(s => s.state === 'active' && s.expiry && new Date(s.expiry) - now() < 7 * DAY && new Date(s.expiry) > now()).length,
      byPlan: ['pro', 'vip'].map(plan => ({ plan: plan === 'vip' ? 'VIP GOLD' : 'PRO', count: subs.filter(s => s.state === 'active' && s.plan === plan).length })),
    },
    finance: {
      paymentsCompleted: txs.filter(t => t.type === 'payment' && t.status === 'completed').length,
      paymentsPending: txs.filter(t => t.type === 'payment' && t.status === 'pending').length,
      paymentsFailed: txs.filter(t => t.type === 'payment' && t.status === 'failed').length,
      rechargesCompleted: txs.filter(t => t.type === 'recharge' && t.status === 'completed').length,
      rechargesPending: txs.filter(t => t.type === 'recharge' && t.status === 'pending').length,
      completedByCurrency: currencyTotals(txs, 'payment', ['completed']),
      rechargeByCurrency: currencyTotals(txs, 'recharge', ['completed']),
      pendingByCurrency: currencyTotals(txs, 'recharge', ['pending']),
      subscriptionLinkedCount: txs.filter(t => t.subscriptionId).length,
    },
    support: {
      ticketsOpen: tickets.filter(t => ['new', 'open'].includes(t.status)).length,
      ticketsWaitingStaff: tickets.filter(t => t.status === 'waiting_staff').length,
      ticketsNewConversations: tickets.filter(t => t.status === 'new').length,
      ticketsClosed: tickets.filter(t => t.status === 'closed').length,
      slaBreached: tickets.filter(t => ['new', 'open'].includes(t.status) && now() - new Date(t.createdAt) > 8 * 3600000).length,
    },
    staff: { analysts: store.data.analysts.filter(a => a.status === 'active').length, analystsTotal: store.data.analysts.length, supportAgents: store.data.staff.filter(s => (s.roles || []).includes('support_agent') && s.status === 'active').length },
    recommendations: { active: recs.filter(r => r.status === 'active').length, total: recs.length },
    mcp: { activeConnections: mcp.clients.filter(c => c.status === 'connected').length, clientsTotal: mcp.clients.length, activeTokens: mcp.tokens.filter(t => t.status === 'active').length, requestsToday: mcp.tokens.reduce((a, t) => a + (t.usageToday || 0), 0), errors24h: mcp.logs.filter(l => !l.ok && now() - new Date(l.at) < DAY).length },
  };
}

const iso = (ms) => new Date(ms).toISOString();

function chartData(store) {
  const users = store.data.users, subs = store.data.subscriptions, txs = store.data.transactions, recs = store.data.recommendations, tickets = store.data.tickets, mcp = store.data.mcp;
  // نمو المستخدمين: تراكمي شهري لآخر 12 شهراً
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`, start: d.getTime() });
  }
  const growth = months.map(m => ({
    label: m.label,
    newUsers: users.filter(u => u.registeredAt >= iso(m.start) && u.registeredAt < iso(m.start + 31 * DAY)).length,
    cumulative: users.filter(u => u.registeredAt < iso(m.start + 31 * DAY)).length,
  }));
  // المدفوعات المكتملة شهرياً لكل عملة (آخر 6 أشهر — لا خلط عملات)
  const paymentsByCurrency = {};
  for (const t of txs.filter(x => x.type === 'payment' && x.status === 'completed')) {
    const k = `${new Date(t.createdAt).getFullYear()}-${String(new Date(t.createdAt).getMonth() + 1).padStart(2, '0')}`;
    paymentsByCurrency[t.currency] = paymentsByCurrency[t.currency] || {};
    paymentsByCurrency[t.currency][k] = (paymentsByCurrency[t.currency][k] || 0) + t.amount;
  }
  return {
    usersGrowth: growth,
    subscriptionDistribution: [
      { label: 'FREE', value: users.filter(u => u.tier === 'free').length },
      { label: 'PRO', value: users.filter(u => u.tier === 'pro').length },
      { label: 'VIP GOLD', value: users.filter(u => u.tier === 'vip').length },
    ],
    paymentsByCurrency,
    recommendationsByStatus: ['active', 'completed', 'closed_sl', 'manual_closed'].map(s => ({ label: s, value: recs.filter(r => r.status === s).length })),
    ticketsByStatus: ['new', 'open', 'waiting_staff', 'waiting_user', 'closed'].map(s => ({ label: s, value: tickets.filter(t => t.status === s).length })),
    mcpUsageByHour: Array.from({ length: 24 }, (_, h) => ({ label: `${String(h).padStart(2, '0')}:00`, value: mcp.logs.filter(l => new Date(l.at).getHours() === h).length })),
    marketSync: store.data.market.syncHistory.slice(0, 10).map(s => ({ label: new Date(s.at).getHours() + ':00', value: s.candlesSynced, status: s.status })),
  };
}

function servicesStatus(store) {
  const feeds = store.data.market.feeds || [];
  const feedDown = feeds.some(f => f.status !== 'live');
  return [
    { id: 'api', nameAr: 'الـAPI الموحد للمنظومة', status: 'operational', detail: upstream.upstreamConfigured() ? 'مربوط بالـBackend الحي' : 'بيئة مرجعية محلية (بلا ربط إنتاجي)' },
    { id: 'db', nameAr: 'قاعدة البيانات', status: 'operational', detail: 'المخزن المرجعي سليم (قراءة/كتابة)' },
    { id: 'mcp', nameAr: 'خادم MCP', status: store.data.mcp.clients.some(c => c.status === 'connected') ? 'operational' : 'degraded', detail: `${store.data.mcp.clients.filter(c => c.status === 'connected').length} عميل متصل` },
    { id: 'market', nameAr: 'تغذية بيانات الذهب', status: feedDown ? 'degraded' : 'operational', detail: feeds.map(f => f.name).join(' • ') || 'لا تغذية مربوطة' },
    { id: 'push', nameAr: 'خدمة الإشعارات', status: 'operational', detail: `${store.data.notifications.deliveries.filter(d => d.status === 'delivered').length} إشعار مسلّم حديثاً` },
    { id: 'jobs', nameAr: 'المهام الخلفية والنسخ الاحتياطي', status: store.data.backups[0]?.status === 'success' ? 'operational' : 'warning', detail: `آخر نسخة: ${store.data.backups[0]?.at || 'لا شيء'}` },
  ];
}

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms } = ctx;

  if (p === '/api/overview/dashboard' && req.method === 'GET') {
    const denied = requirePerms(['overview.view']); if (denied) return denied;
    return ok(res, { stats: dashboardStats(store), charts: chartData(store), generatedAt: iso(now()) });
  }

  if (p === '/api/overview/services' && req.method === 'GET') {
    const denied = requirePerms(['overview.view', 'ops.read']); if (denied) return denied;
    return ok(res, { services: servicesStatus(store), incidents: store.data.incidents.slice(0, 5) });
  }

  if (p === '/api/overview/analytics' && req.method === 'GET') {
    const denied = requirePerms(['analytics.view', 'overview.view']); if (denied) return denied;
    const users = store.data.users, subs = store.data.subscriptions, txs = store.data.transactions;
    const paidSignups = users.filter(u => u.tier !== 'free').length;
    const recs = store.data.recommendations;
    const win = recs.filter(r => ['completed', 'manual_closed'].includes(r.status));
    const wins = win.filter(r => String(r.result).includes('profit') || String(r.result).includes('achieved')).length;
    const analystPerf = store.data.analysts.map(a => ({
      id: a.id, name: a.displayNameAr || a.name,
      total: recs.filter(r => r.analystId === a.id).length,
      active: recs.filter(r => r.analystId === a.id && r.status === 'active').length,
      wins: recs.filter(r => r.analystId === a.id && (r.result || '').includes('achieved')).length,
      stopped: recs.filter(r => r.analystId === a.id && r.status === 'closed_sl').length,
    }));
    const supportPerf = store.data.staff
      .filter(s => (s.roles || []).includes('support_agent') || (s.roles || []).includes('support_manager'))
      .map(s => ({ id: s.id, name: s.name, assigned: store.data.tickets.filter(t => t.assigneeId === s.id).length, closed: store.data.tickets.filter(t => t.assigneeId === s.id && t.status === 'closed').length }));
    return ok(res, {
      conversion: { totalUsers: users.length, paidUsers: paidSignups, rate: users.length ? Math.round((paidSignups / users.length) * 1000) / 10 : 0 },
      revenueMonthlyByCurrency: (() => {
        const byCur = {};
        for (const t of txs.filter(x => x.type === 'payment' && x.status === 'completed')) {
          const k = `${new Date(t.createdAt).getFullYear()}-${String(new Date(t.createdAt).getMonth() + 1).padStart(2, '0')}`;
          byCur[t.currency] = byCur[t.currency] || {};
          byCur[t.currency][k] = Math.round(((byCur[t.currency][k] || 0) + t.amount) * 1e8) / 1e8;
        }
        return byCur;
      })(),
      subscriptionsLifecycle: { active: subs.filter(s => s.state === 'active').length, expiring7d: subs.filter(s => s.state === 'active' && s.expiry && new Date(s.expiry) - now() < 7 * DAY).length, expired30d: subs.filter(s => s.state === 'expired' && s.expiry >= iso(now() - 30 * DAY)).length },
      recommendationPerformance: { total: recs.length, wins, stopped: recs.filter(r => r.status === 'closed_sl').length, winRate: win.length ? Math.round((wins / win.length) * 100) : 0 },
      analysts: analystPerf, support: supportPerf, generatedAt: iso(now()),
    });
  }

  if (p === '/api/overview/activity' && req.method === 'GET') {
    const denied = requirePerms(['overview.view']); if (denied) return denied;
    const limit = Math.min(50, parseInt(q.get('limit') || '15', 10));
    const recentAudit = audit.read({ limit: 10 }).items.map(a => ({ id: `aud-${a.seq}`, kind: 'audit', text: `${a.action} — ${a.actorName || 'النظام'}`, at: a.at, result: a.result }));
    return ok(res, { items: [...store.data.activity.slice(0, limit), ...recentAudit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit) });
  }

  // ---------- البحث الشامل: كل نتيجة محكومة بصلاحية وحدتها ----------
  if (p === '/api/search' && req.method === 'GET') {
    const term = String(q.get('q') || '').trim().toLowerCase();
    if (term.length < 2) return fail(res, 400, 'query_too_short');
    const match = (v) => v && String(v).toLowerCase().includes(term);
    const groups = [];
    const add = (type, permission, items) => { if (items.length && hasPermission(ctx.account, permission, store)) groups.push({ type, count: items.length, items: items.slice(0, 8) }); };

    add('users', 'users.read', store.data.users.filter(u => match(u.name) || match(u.email) || match(u.publicId) || match(u.id)).map(u => ({ id: u.id, title: u.name, sub: `${u.publicId} • ${u.email}`, tier: u.tier, state: u.state })));
    add('staff', 'staff.read', store.data.staff.filter(s => match(s.name) || match(s.email)).map(s => ({ id: s.id, title: s.name, sub: s.email, roles: s.roles, state: s.status })));
    add('analysts', 'analysts.read', store.data.analysts.filter(a => match(a.name) || match(a.email)).map(a => ({ id: a.id, title: a.displayNameAr || a.name, sub: a.email, state: a.status })));
    add('tickets', 'tickets.view', store.data.tickets.filter(t => match(t.id) || match(t.subject)).map(t => ({ id: t.id, title: t.subject, sub: `${t.id} • ${t.status}` })));
    add('subscriptions', 'subscriptions.view', store.data.subscriptions.filter(s => match(s.id) || match(store.data.users.find(u => u.id === s.userId)?.name)).map(s => ({ id: s.id, title: `${s.plan} — ${store.data.users.find(u => u.id === s.userId)?.name || s.userId}`, sub: `${s.id} • ${s.state}` })));
    add('transactions', 'financial.view', store.data.transactions.filter(t => match(t.id) || match(t.txid) || match(store.data.users.find(u => u.id === t.userId)?.name)).map(t => ({ id: t.id, title: `${t.type} ${t.amount} ${t.currency}`, sub: `${t.id} • ${t.status}` })));
    add('recommendations', 'recommendations.read', store.data.recommendations.filter(r => match(r.id) || match(r.symbol)).map(r => ({ id: r.id, title: `${r.direction} ${r.symbol} @ ${r.entry}`, sub: `${r.id} • ${r.status}` })));
    add('tokens', 'mcp.tokens', store.data.mcp.tokens.filter(t => match(t.name) || match(t.prefix)).map(t => ({ id: t.id, title: t.name, sub: `${t.prefix}••• • ${t.status}` })));
    add('audit', 'audit.view', audit.read({ target: term, limit: 6 }).items.map(a => ({ id: String(a.seq), title: `${a.action}`, sub: `${a.actorName || 'النظام'} • ${a.at}` })));
    audit({ action: 'search.global', result: 'success', targetType: 'search', targetId: term.slice(0, 40), reason: 'بحث شامل من لوحة القيادة' });
    return ok(res, { groups, total: groups.reduce((a, g) => a + g.count, 0) });
  }

  // ---------- الإجراءات السريعة ----------
  if (p === '/api/overview/quick-actions' && req.method === 'GET') {
    const denied = requirePerms(['overview.view']); if (denied) return denied;
    return ok(res, {
      actions: [
        { id: 'find_user', titleAr: 'البحث عن مستخدم', permission: 'users.read', target: 'users', icon: 'user' },
        { id: 'activate_sub', titleAr: 'تفعيل اشتراك يدوي', permission: 'subscriptions.manual', target: 'subscriptions/activate', icon: 'sub', sensitive: true },
        { id: 'suspend_sub', titleAr: 'إيقاف اشتراك', permission: 'subscriptions.suspend', target: 'subscriptions', icon: 'sub', sensitive: true },
        { id: 'review_tx', titleAr: 'مراجعة معاملة', permission: 'financial.view', target: 'finance', icon: 'money' },
        { id: 'verify_pending', titleAr: 'تحقق تعبئة معلقة', permission: 'financial.verify', target: 'finance/verify', icon: 'money', sensitive: true },
        { id: 'open_ticket', titleAr: 'فتح/مراجعة تذكرة', permission: 'tickets.view', target: 'support', icon: 'ticket' },
        { id: 'security_review', titleAr: 'مراجعة تنبيه أمني', permission: 'security.read', target: 'security', icon: 'shield' },
        { id: 'mcp_status', titleAr: 'حالة MCP', permission: 'mcp.read', target: 'mcp', icon: 'plug' },
        { id: 'services_health', titleAr: 'صحة الخدمات', permission: 'ops.read', target: 'operations', icon: 'pulse' },
        { id: 'finance_reports', titleAr: 'التقارير المالية', permission: 'reports.view', target: 'finance/reports', icon: 'chart' },
      ].filter(a => hasPermission(ctx.account, a.permission, store)),
    });
  }

  return null;
};

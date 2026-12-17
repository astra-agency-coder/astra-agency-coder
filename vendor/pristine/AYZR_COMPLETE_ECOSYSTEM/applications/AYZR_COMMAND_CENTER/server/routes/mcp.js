'use strict';
/**
 * مركز إدارة MCP: الحالة، العملاء المتصلون، التوكنات (إنشاء/تدوير/إبطال — القيمة الكاملة تُعرض مرة واحدة)،
 * الاستهلاك، حدود الاستخدام، سجلات الاتصال. لا تُخزن قيمة التوكن الخام أبداً — hash فقط + بادئة للعرض.
 */
'use strict';

const crypto = require('crypto');
const { ok, fail, paginate } = require('../lib/http');

function tokenView(t) {
  return { id: t.id, name: t.name, prefix: t.prefix, scope: t.scope, status: t.status, createdAt: t.createdAt, expiresAt: t.expiresAt, lastUsedAt: t.lastUsedAt, dailyLimit: t.dailyLimit, monthlyLimit: t.monthlyLimit, usageToday: t.usageToday, usageMonth: t.usageMonth, createdBy: t.createdBy };
}

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account } = ctx;
  const mcp = store.data.mcp;

  if (p === '/api/mcp/overview' && req.method === 'GET') {
    const denied = requirePerms(['mcp.read']); if (denied) return denied;
    const connected = mcp.clients.filter(c => c.status === 'connected');
    const ok24h = mcp.logs.filter(l => l.ok && Date.now() - new Date(l.at) < 86400000).length;
    const fail24h = mcp.logs.filter(l => !l.ok && Date.now() - new Date(l.at) < 86400000).length;
    const latencies = mcp.logs.map(l => l.latencyMs).sort((a, b) => a - b);
    const toolUsage = {};
    for (const l of mcp.logs) toolUsage[l.tool] = (toolUsage[l.tool] || 0) + 1;
    return ok(res, {
      serverStatus: connected.length ? 'operational' : 'no_clients',
      clientsConnected: connected.length, clientsTotal: mcp.clients.length,
      activeTokens: mcp.tokens.filter(t => t.status === 'active').length,
      requestsToday: mcp.tokens.reduce((a, t) => a + (t.usageToday || 0), 0),
      requestsMonth: mcp.tokens.reduce((a, t) => a + (t.usageMonth || 0), 0),
      successRate24h: (ok24h + fail24h) ? Math.round((ok24h / (ok24h + fail24h)) * 1000) / 10 : null,
      failures24h: fail24h,
      avgLatencyMs: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null,
      p95LatencyMs: latencies.length ? latencies[Math.floor(latencies.length * 0.95) - 1] || latencies[latencies.length - 1] : null,
      toolDistribution: Object.entries(toolUsage).map(([tool, count]) => ({ tool, count })),
      limits: mcp.limits,
    });
  }

  if (p === '/api/mcp/clients' && req.method === 'GET') {
    const denied = requirePerms(['mcp.clients', 'mcp.read']); if (denied) return denied;
    let list = mcp.clients.slice();
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(c => c.status === status);
    return ok(res, paginate(list, q));
  }

  const clMatch = p.match(/^\/api\/mcp\/clients\/([^/]+)\/revoke$/);
  if (clMatch && req.method === 'POST') {
    const denied = requirePerms(['mcp.clients']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const c = mcp.clients.find(x => x.id === clMatch[1]);
    if (!c) return fail(res, 404, 'client_not_found');
    const before = c.status;
    c.status = 'revoked'; c.lastSeen = c.lastSeen;
    store.save();
    audit({ action: 'mcp.client_revoke', result: 'success', targetType: 'mcp_client', targetId: c.id, targetName: c.name, reason: body.reason, before: { status: before }, after: { status: 'revoked' }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { client: c });
  }

  if (p === '/api/mcp/tokens' && req.method === 'GET') {
    const denied = requirePerms(['mcp.tokens', 'mcp.read']); if (denied) return denied;
    let list = mcp.tokens.slice();
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(t => t.status === status);
    return ok(res, paginate(list.map(tokenView), q));
  }

  // إنشاء توكن — القيمة الكاملة تُعرض مرة واحدة في هذه الاستجابة فقط
  if (p === '/api/mcp/tokens' && req.method === 'POST') {
    const denied = requirePerms(['mcp.tokens']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    if (!body.name) return fail(res, 400, 'name_required');
    const scope = ['read', 'write'].includes(body.scope) ? body.scope : 'read';
    const raw = `ayzr_sk_${crypto.randomBytes(24).toString('hex')}`;
    const rec = {
      id: `mt-${Date.now().toString(36)}`, name: String(body.name).slice(0, 80),
      prefix: raw.slice(0, 12), hash: crypto.createHash('sha256').update(raw).digest('hex'),
      scope, status: 'active', createdAt: new Date().toISOString(),
      expiresAt: body.expiresAt || new Date(Date.now() + 90 * 86400000).toISOString(),
      lastUsedAt: null,
      dailyLimit: Math.max(1, parseInt(body.dailyLimit || mcp.limits.defaultDaily, 10)),
      monthlyLimit: Math.max(1, parseInt(body.monthlyLimit || mcp.limits.defaultMonthly, 10)),
      usageToday: 0, usageMonth: 0, createdBy: account.name,
    };
    mcp.tokens.unshift(rec); store.save();
    audit({ action: 'mcp.token_create', result: 'success', targetType: 'mcp_token', targetId: rec.id, targetName: rec.name, reason: body.reason, after: { scope, dailyLimit: rec.dailyLimit, monthlyLimit: rec.monthlyLimit, expiresAt: rec.expiresAt }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { token: tokenView(rec), oneTimeValue: raw, warning: 'هذه القيمة الكاملة تُعرض مرة واحدة فقط — لا يمكن استرجاعها لاحقاً' });
  }

  const tkMatch = p.match(/^\/api\/mcp\/tokens\/([^/]+)\/(revoke|rotate|limits)$/);
  if (tkMatch && req.method === 'POST') {
    const denied = requirePerms(['mcp.tokens']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const t = mcp.tokens.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'token_not_found');
    const action = tkMatch[2];
    if (action === 'revoke') {
      const before = t.status;
      t.status = 'revoked';
      store.save();
      audit({ action: 'mcp.token_revoke', result: 'success', targetType: 'mcp_token', targetId: t.id, targetName: t.name, reason: body.reason, before: { status: before }, after: { status: 'revoked' }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { token: tokenView(t) });
    }
    if (action === 'rotate') {
      const raw = `ayzr_sk_${crypto.randomBytes(24).toString('hex')}`;
      t.hash = crypto.createHash('sha256').update(raw).digest('hex');
      t.prefix = raw.slice(0, 12); t.status = 'active';
      store.save();
      audit({ action: 'mcp.token_rotate', result: 'success', targetType: 'mcp_token', targetId: t.id, targetName: t.name, reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { token: tokenView(t), oneTimeValue: raw, warning: 'القيمة الجديدة تُعرض مرة واحدة — القيمة القديمة أُبطلت' });
    }
    if (action === 'limits') {
      const before = { dailyLimit: t.dailyLimit, monthlyLimit: t.monthlyLimit };
      if (body.dailyLimit !== undefined) t.dailyLimit = Math.max(1, parseInt(body.dailyLimit, 10) || t.dailyLimit);
      if (body.monthlyLimit !== undefined) t.monthlyLimit = Math.max(1, parseInt(body.monthlyLimit, 10) || t.monthlyLimit);
      store.save();
      audit({ action: 'mcp.token_limits', result: 'success', targetType: 'mcp_token', targetId: t.id, targetName: t.name, reason: body.reason, before, after: { dailyLimit: t.dailyLimit, monthlyLimit: t.monthlyLimit }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { token: tokenView(t) });
    }
    return fail(res, 400, 'unknown_action');
  }

  if (p === '/api/mcp/logs' && req.method === 'GET') {
    const denied = requirePerms(['mcp.read']); if (denied) return denied;
    let list = mcp.logs.slice().sort((a, b) => b.at.localeCompare(a.at));
    const okFilter = q.get('ok'); if (okFilter === 'false') list = list.filter(l => !l.ok); else if (okFilter === 'true') list = list.filter(l => l.ok);
    return ok(res, paginate(list, q));
  }

  if (p === '/api/mcp/limits' && req.method === 'PATCH') {
    const denied = requirePerms(['mcp.limits']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const before = { ...mcp.limits };
    if (body.defaultDaily !== undefined) mcp.limits.defaultDaily = Math.max(1, parseInt(body.defaultDaily, 10) || mcp.limits.defaultDaily);
    if (body.defaultMonthly !== undefined) mcp.limits.defaultMonthly = Math.max(1, parseInt(body.defaultMonthly, 10) || mcp.limits.defaultMonthly);
    store.save();
    audit({ action: 'mcp.limits_update', result: 'success', targetType: 'mcp', targetId: 'limits', reason: body.reason, before, after: { ...mcp.limits }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { limits: mcp.limits });
  }

  return null;
};

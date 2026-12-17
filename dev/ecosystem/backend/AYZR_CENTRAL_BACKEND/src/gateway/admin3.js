'use strict';
/** بوابة Command Center — الجزء الثالث: المحللون والتوصيات، MCP، السوق، الإشعارات، المحتوى، التطبيقات/Flags، الفريق والأدوار، الأمان والتدقيق، الإعدادات، العمليات. */
'use strict';

const cfg = require('../config');
const { ok, fail, paginate, csvResponse } = require('../core/http');
const cryptoCore = require('../core/crypto');
const sessions = require('../core/sessions');
const recService = require('../modules/recommendations/service');
const { nowIso } = require('./common');
const { adminSessions, adminPerms } = require('./admin');

const PROTECTED_SETTINGS = ['security.mfa_required_owner', 'subscriptions.tiers'];
const CONTENT_SECTIONS = ['pages', 'articles', 'news', 'faq', 'changelog', 'downloads', 'seo', 'legal'];

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, ledger, body, notify, ws } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';
  const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
  if (!p.startsWith('/api/')) return null;
  const sidRaw = ctx.sid || null;
  const sess = sidRaw ? adminSessions.get(sidRaw) : null;
  const account = sess ? store.data.accounts.find(a => a.id === sess.accountId) : null;
  if (!account) return null;
  const hasPerm = (perm) => { const perms = adminPerms(account); return perms.includes('*') || perms.includes(perm); };
  const requirePerms = (perms) => {
    if (!perms.some(x => hasPerm(x))) {
      audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'permission.denied', targetType: 'permission', targetId: perms.join('|'), result: 'denied', ip, ua, app: 'admin' });
      return fail(res, 403, 'forbidden', { required: perms });
    }
    return null;
  };
  const requireSensitive = () => {
    if (!sess.elevatedUntil || sess.elevatedUntil < Date.now()) return fail(res, 428, 'reauth_required', { elevationMinutes: 5 });
    if (mutating && (!body.reason || String(body.reason).trim().length < 10)) return fail(res, 400, 'reason_required', { minReasonLength: 10 });
    return null;
  };
  const A = (extra) => ({ actorType: 'admin', actorId: account.id, actorName: account.username, ip, ua, app: 'admin', ...extra });

  // ================= المحللون والتوصيات =================
  if (p === '/api/analysts' && req.method === 'GET') {
    const denied = requirePerms(['analysts.read']); if (denied) return denied;
    const items = store.data.accounts.filter(a => a.role === 'analyst').map(a => ({
      id: a.id, name: a.displayName, displayNameAr: a.displayName, email: a.recoveryEmail, status: a.status,
      vipChannel: !!a.vipChannel, permissions: a.analystPerms || [], joinedAt: a.createdAt, lastActivity: a.lastLoginAt,
      recommendationsCount: store.data.recommendations.filter(r => r.analystId === a.id).length,
      activeCount: store.data.recommendations.filter(r => r.analystId === a.id && r.status === 'active').length,
      winsCount: store.data.recommendations.filter(r => r.analystId === a.id && ['tp3', 'closed'].includes(r.status)).length,
    }));
    return ok(res, paginate(items, q, 20));
  }
  const anMatch = p.match(/^\/api\/analysts\/([^/]+)$/);
  if (anMatch && req.method === 'PATCH') {
    const denied = requirePerms(['analysts.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const a = store.data.accounts.find(x => x.id === anMatch[1] && x.role === 'analyst');
    if (!a) return fail(res, 404, 'analyst_not_found');
    const before = { status: a.status, vipChannel: !!a.vipChannel };
    if (body.status !== undefined) { if (!['active', 'suspended', 'hidden'].includes(body.status)) return fail(res, 400, 'status_invalid'); a.status = body.status; if (a.status !== 'active') sessions.revokeAccountSessions(a.id); }
    if (body.vipChannel !== undefined) a.vipChannel = !!body.vipChannel;
    if (body.displayNameAr !== undefined) a.displayName = String(body.displayNameAr).trim().slice(0, 60);
    store.save();
    audit({ ...A({ action: 'analysts.update', targetType: 'analyst', targetId: a.id, targetName: a.displayName, reason: body.reason, before, after: { status: a.status, vipChannel: a.vipChannel } }) });
    return ok(res, { analyst: { id: a.id, status: a.status, vipChannel: a.vipChannel, displayNameAr: a.displayName } });
  }
  if (p === '/api/recommendations' && req.method === 'GET') {
    const denied = requirePerms(['recommendations.read']); if (denied) return denied;
    let list = store.data.recommendations.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const status = q.get('status');
    if (status && status !== 'all') {
      if (status === 'completed') list = list.filter(r => ['tp3', 'closed'].includes(r.status));
      else if (status === 'closed') list = list.filter(r => ['sl', 'closed'].includes(r.status));
      else list = list.filter(r => r.status === status);
    }
    const dir = q.get('direction'); if (dir && dir !== 'all') list = list.filter(r => r.direction === dir);
    const aud = q.get('audience'); if (aud && aud !== 'all') list = list.filter(r => r.audience === aud);
    const page = paginate(list.map(r => ({ ...r, analystName: store.data.accounts.find(a => a.id === r.analystId)?.displayName || r.analystName })), q, 15);
    return ok(res, { items: page.items, page: page.page, total: page.total, totalPages: page.totalPages });
  }
  const recMatch = p.match(/^\/api\/recommendations\/([^/]+)$/);
  if (recMatch && req.method === 'GET') {
    const denied = requirePerms(['recommendations.read']); if (denied) return denied;
    const r = store.data.recommendations.find(x => x.id === recMatch[1]);
    if (!r) return fail(res, 404, 'recommendation_not_found');
    audit({ ...A({ action: 'recommendations.view', targetType: 'recommendation', targetId: r.id }) });
    return ok(res, { recommendation: r, analystName: store.data.accounts.find(a => a.id === r.analystId)?.displayName || r.analystName, audit: audit.read({ target: r.id, limit: 15 }).items });
  }
  if (recMatch && req.method === 'POST') {
    const denied = requirePerms(['recommendations.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const r = store.data.recommendations.find(x => x.id === recMatch[1]);
    if (!r) return fail(res, 404, 'recommendation_not_found');
    if (r.status === 'active' && body.action === 'admin_close') {
      const before = r.status;
      recService.applyUpdate(store, notify, ws, r, 'closed', { label: 'إغلاق إداري', detail: `بواسطة ${account.displayName}` });
      audit({ ...A({ action: 'recommendations.admin_close', targetType: 'recommendation', targetId: r.id, reason: body.reason, before, after: r.status }) });
      return ok(res, { recommendation: r });
    }
    if (body.action === 'admin_note') {
      r.timeline.push({ kind: 'admin_note', time: nowIso(), label: 'ملاحظة إدارية', detail: String(body.note || body.reason || '').slice(0, 300), by: account.displayName });
      store.save();
      audit({ ...A({ action: 'recommendations.admin_note', targetType: 'recommendation', targetId: r.id, reason: body.reason }) });
      return ok(res, { recommendation: r });
    }
    return fail(res, 400, 'unknown_action', { allowed: ['admin_close', 'admin_note'] });
  }

  // ================= MCP =================
  if (p === '/api/mcp/overview' && req.method === 'GET') {
    const denied = requirePerms(['mcp.read']); if (denied) return denied;
    const mcp = store.data.mcp;
    const ok24 = mcp.logs.filter(l => l.ok && Date.now() - new Date(l.at) < 86400000).length;
    const fail24 = mcp.logs.filter(l => !l.ok && Date.now() - new Date(l.at) < 86400000).length;
    const lat = mcp.logs.map(l => l.latencyMs).sort((a, b) => a - b);
    const toolUsage = {};
    for (const l of mcp.logs) toolUsage[l.tool] = (toolUsage[l.tool] || 0) + 1;
    return ok(res, {
      serverStatus: mcp.clients.some(c => c.status === 'connected') ? 'operational' : 'no_clients',
      clientsConnected: mcp.clients.filter(c => c.status === 'connected').length, clientsTotal: mcp.clients.length,
      activeTokens: mcp.tokens.filter(t => t.status === 'active').length,
      requestsToday: mcp.tokens.reduce((a, t) => a + (t.usageToday || 0), 0),
      requestsMonth: mcp.tokens.reduce((a, t) => a + (t.usageMonth || 0), 0),
      successRate24h: (ok24 + fail24) ? Math.round((ok24 / (ok24 + fail24)) * 1000) / 10 : null,
      failures24h: fail24, avgLatencyMs: lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null,
      p95LatencyMs: lat.length ? lat[Math.min(lat.length - 1, Math.floor(lat.length * 0.95))] : null,
      toolDistribution: Object.entries(toolUsage).map(([tool, count]) => ({ tool, count })), limits: mcp.limits,
    });
  }
  if (p === '/api/mcp/clients' && req.method === 'GET') {
    const denied = requirePerms(['mcp.clients', 'mcp.read']); if (denied) return denied;
    return ok(res, paginate(store.data.mcp.clients, q, 20));
  }
  const clRev = p.match(/^\/api\/mcp\/clients\/([^/]+)\/revoke$/);
  if (clRev && req.method === 'POST') {
    const denied = requirePerms(['mcp.clients']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const c = store.data.mcp.clients.find(x => x.id === clRev[1]);
    if (!c) return fail(res, 404, 'client_not_found');
    const before = c.status; c.status = 'revoked'; store.save();
    audit({ ...A({ action: 'mcp.client_revoke', targetType: 'mcp_client', targetId: c.id, targetName: c.name, reason: body.reason, before: { status: before }, after: { status: 'revoked' } }) });
    return ok(res, { client: c });
  }
  if (p === '/api/mcp/tokens' && req.method === 'GET') {
    const denied = requirePerms(['mcp.tokens', 'mcp.read']); if (denied) return denied;
    let list = store.data.mcp.tokens.slice();
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(t => t.status === status);
    return ok(res, paginate(list.map(t => ({ ...t, hash: undefined })), q, 20));
  }
  if (p === '/api/mcp/tokens' && req.method === 'POST') {
    const denied = requirePerms(['mcp.tokens']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    if (!body.name) return fail(res, 400, 'name_required');
    const raw = `ayzr_sk_${cryptoCore.randomHex(48)}`;
    const rec = { id: `mt-${Date.now().toString(36)}`, name: String(body.name).slice(0, 80), prefix: raw.slice(0, 12), hash: cryptoCore.sha256Hex(raw), scope: ['read', 'write'].includes(body.scope) ? body.scope : 'read', status: 'active', createdAt: nowIso(), expiresAt: body.expiresAt || new Date(Date.now() + 90 * 86400000).toISOString(), lastUsedAt: null, dailyLimit: parseInt(body.dailyLimit, 10) || store.data.mcp.limits.defaultDaily, monthlyLimit: parseInt(body.monthlyLimit, 10) || store.data.mcp.limits.defaultMonthly, usageToday: 0, usageMonth: 0, createdBy: account.displayName };
    store.data.mcp.tokens.unshift(rec); store.save();
    audit({ ...A({ action: 'mcp.token_create', targetType: 'mcp_token', targetId: rec.id, targetName: rec.name, reason: body.reason, after: { scope: rec.scope } }) });
    return ok(res, { token: rec, oneTimeValue: raw, warning: 'القيمة الكاملة تُعرض مرة واحدة فقط' });
  }
  const tkAct = p.match(/^\/api\/mcp\/tokens\/([^/]+)\/(revoke|rotate)$/);
  if (tkAct && req.method === 'POST') {
    const denied = requirePerms(['mcp.tokens']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const t = store.data.mcp.tokens.find(x => x.id === tkAct[1]);
    if (!t) return fail(res, 404, 'token_not_found');
    if (tkAct[2] === 'revoke') { const before = t.status; t.status = 'revoked'; store.save(); audit({ ...A({ action: 'mcp.token_revoke', targetType: 'mcp_token', targetId: t.id, targetName: t.name, reason: body.reason, before: { status: before }, after: { status: 'revoked' } }) }); return ok(res, { token: t }); }
    const raw = `ayzr_sk_${cryptoCore.randomHex(48)}`;
    t.hash = cryptoCore.sha256Hex(raw); t.prefix = raw.slice(0, 12); t.status = 'active'; store.save();
    audit({ ...A({ action: 'mcp.token_rotate', targetType: 'mcp_token', targetId: t.id, targetName: t.name, reason: body.reason }) });
    return ok(res, { token: t, oneTimeValue: raw, warning: 'القيمة الجديدة تُعرض مرة واحدة' });
  }
  if (p === '/api/mcp/logs' && req.method === 'GET') {
    const denied = requirePerms(['mcp.read']); if (denied) return denied;
    return ok(res, paginate(store.data.mcp.logs.slice().sort((a, b) => b.at.localeCompare(a.at)), q, 20));
  }

  // ================= السوق =================
  if (p === '/api/market/overview' && req.method === 'GET') {
    const denied = requirePerms(['market.read', 'overview.view']); if (denied) return denied;
    const m = store.data.market;
    return ok(res, { feeds: m.feeds, indicators: m.indicators, timeframes: m.timeframes, overall: m.feeds.every(f => f.status === 'live') ? 'operational' : 'degraded', lastUpdate: m.feeds.map(f => f.lastUpdate).sort().reverse()[0] || null, errors: m.errors.slice(0, 10), news: m.news.slice(0, 5), calendar: m.calendar.slice(0, 5), note: 'الأسعار تعمل داخل Backend السوق — هذه لوحة مراقبة، والمنتج الحالي XAU/USD فقط' });
  }
  if (p === '/api/market/sync-history' && req.method === 'GET') return ok(res, paginate(store.data.market.syncHistory.slice().reverse(), q, 10));
  if (p === '/api/market/sync/trigger' && req.method === 'POST') {
    const denied = requirePerms(['market.ops']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    audit({ ...A({ action: 'market.sync_trigger', targetType: 'market', targetId: 'sync', result: 'blocked_missing_upstream', reason: body.reason }) });
    return fail(res, 501, 'backend_endpoint_missing', { required: 'POST /market/sync على Backend بيانات السوق' });
  }

  // ================= الإشعارات (إدارة) =================
  if (p === '/api/notifications/templates' && req.method === 'GET') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    return ok(res, { items: store.data.notificationTemplates });
  }
  if (p === '/api/notifications/templates' && req.method === 'POST') {
    const denied = requirePerms(['notifications.templates']); if (denied) return denied;
    const rec = { id: `nt-t-${Date.now().toString(36)}`, key: String(body.key || `tpl_${Date.now()}`).slice(0, 40), titleAr: String(body.titleAr || '').slice(0, 150), bodyAr: String(body.bodyAr || '').slice(0, 1000), channel: ['push', 'in_app'].includes(body.channel) ? body.channel : 'push', createdAt: nowIso(), createdBy: account.displayName };
    store.data.notificationTemplates.push(rec); store.save();
    audit({ ...A({ action: 'notifications.template_create', targetType: 'notification_template', targetId: rec.id, reason: body.reason, after: rec }) });
    return ok(res, { template: rec });
  }
  if (p === '/api/notifications/preview' && req.method === 'POST') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    const audience = String(body.audience || 'all');
    const targets = notify.resolveTargets({ audience });
    return ok(res, { recipientsEstimate: targets.length, audience, title: body.titleAr, body: body.bodyAr, requiresExplicitConfirm: true });
  }
  if (p === '/api/notifications/send' && req.method === 'POST') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    if (body.confirm !== true) return fail(res, 428, 'explicit_confirm_required');
    const audience = String(body.audience || 'all');
    const targets = notify.resolveTargets({ audience });
    if (targets.length > 200 && account.role !== 'owner') return fail(res, 403, 'owner_approval_required_for_mass_send', { recipients: targets.length });
    const r = notify.emit(body.type || 'admin_broadcast', { audience }, { titleAr: String(body.titleAr || '').slice(0, 150), bodyAr: String(body.bodyAr || '').slice(0, 500), deepLink: body.deepLink || null, idempotencyKey: body.idempotencyKey, correlationId: body.correlationId });
    const campaign = { id: `cmp-${Date.now().toString(36)}`, titleAr: body.titleAr, audience, recipientsEstimate: targets.length, queued: !!r.queued, deduped: !!r.deduped, status: r.queued ? 'queued' : 'deduped', createdAt: nowIso(), createdBy: account.displayName, reason: body.reason };
    store.data.notificationTemplates.__campaigns = store.data.notificationTemplates.__campaigns || [];
    audit({ ...A({ action: 'notifications.send', targetType: 'campaign', targetId: campaign.id, targetName: campaign.titleAr, reason: body.reason, after: campaign }) });
    return ok(res, { campaign, ...r });
  }
  if (p === '/api/notifications/campaigns' && req.method === 'GET') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    const campaigns = audit.read({ action: 'notifications.send', limit: 50 }).items.map(e => ({ id: e.targetId, titleAr: e.targetName, at: e.at, by: e.actorName, reason: e.reason }));
    const deliveries = store.data.notifications.slice(0, parseInt(q.get('page_size') || '30', 10)).map(n => ({ id: n.id, userId: n.userId, title: n.titleAr, type: n.type, status: n.delivery?.status || 'queued', provider: n.delivery?.provider, failureReason: n.delivery?.failureReason, created_at: n.createdAt, read: !!n.readAt }));
    return ok(res, { items: campaigns, deliveries, stats: store.data.notificationStats });
  }

  // ================= المحتوى (CMS) =================
  const contentMatch = p.match(/^\/api\/content\/([^/]+)(?:\/([^/]+))?$/);
  if (contentMatch) {
    const [, section, id] = contentMatch;
    if (!CONTENT_SECTIONS.includes(section)) return fail(res, 404, 'section_not_found', { allowed: CONTENT_SECTIONS });
    if (req.method === 'GET') {
      const denied = requirePerms(['content.read']); if (denied) return denied;
      const data = store.data.content[section];
      if (section === 'seo' || !Array.isArray(data)) return ok(res, { section, data });
      return ok(res, { section, items: data, counts: { total: data.length, published: data.filter(x => x.status === 'published').length } });
    }
    const denied = requirePerms(['content.write']); if (denied) return denied;
    const sensitive = section === 'legal' || section === 'seo';
    if (sensitive) { const sen = requireSensitive(); if (sen) return sen; }
    if (!body.reason || String(body.reason).trim().length < 5) return fail(res, 400, 'reason_required', { minReasonLength: 5 });
    const collection = store.data.content[section];
    if (req.method === 'POST' && Array.isArray(collection)) {
      const rec = { id: `${section.slice(0, 2)}-${Date.now().toString(36)}`, status: body.status === 'published' ? 'published' : 'draft', createdAt: nowIso() };
      for (const k of ['titleAr', 'bodyAr', 'summaryAr', 'qAr', 'aAr', 'notesAr', 'url', 'author', 'version', 'product', 'platform', 'key']) if (body[k] !== undefined) rec[k] = String(body[k]).slice(0, 5000);
      collection.push(rec); store.save();
      audit({ ...A({ action: 'content.create', targetType: `content_${section}`, targetId: rec.id, reason: body.reason, after: rec }) });
      return ok(res, { item: rec });
    }
    if (req.method === 'PATCH') {
      if (section === 'seo' && !Array.isArray(collection)) {
        const before = { ...collection };
        for (const k of ['titleAr', 'descriptionAr', 'ogImage']) if (body[k] !== undefined) collection[k] = String(body[k]).slice(0, 400);
        if (Array.isArray(body.keywords)) collection.keywords = body.keywords.slice(0, 20);
        collection.updatedAt = nowIso(); collection.updatedBy = account.displayName;
        store.save();
        audit({ ...A({ action: 'content.seo_update', targetType: 'content_seo', targetId: 'seo', reason: body.reason, before, after: collection }) });
        return ok(res, { section, data: collection });
      }
      const item = Array.isArray(collection) ? collection.find(x => x.id === id) : null;
      if (!item) return fail(res, 404, 'content_not_found');
      const before = { status: item.status, titleAr: item.titleAr };
      if (body.action === 'publish') { item.status = 'published'; item.publishedAt = item.publishedAt || nowIso(); }
      else if (body.action === 'hide') item.status = 'hidden';
      else for (const k of ['titleAr', 'bodyAr', 'summaryAr', 'qAr', 'aAr', 'notesAr', 'url', 'version']) if (body.changes?.[k] !== undefined) item[k] = String(body.changes[k]).slice(0, 5000);
      store.save();
      audit({ ...A({ action: `content.${body.action || 'update'}`, targetType: `content_${section}`, targetId: item.id, reason: body.reason, before, after: { status: item.status } }) });
      return ok(res, { item });
    }
  }

  // ================= التطبيقات وFeature Flags =================
  if (p === '/api/apps/products' && req.method === 'GET') {
    const denied = requirePerms(['apps.read']); if (denied) return denied;
    return ok(res, { products: store.data.apps.products });
  }
  const prodMatch = p.match(/^\/api\/apps\/products\/([^/]+)$/);
  if (prodMatch && req.method === 'PATCH') {
    const denied = requirePerms(['apps.write']); if (denied) return denied;
    const prod = store.data.apps.products.find(x => x.id === prodMatch[1]);
    if (!prod) return fail(res, 404, 'product_not_found');
    const before = { serviceStatus: prod.serviceStatus, publishStatus: prod.publishStatus };
    if (body.serviceStatus && ['operational', 'degraded', 'maintenance', 'offline'].includes(body.serviceStatus)) prod.serviceStatus = body.serviceStatus;
    if (body.publishStatus && ['published', 'unlisted', 'draft'].includes(body.publishStatus)) prod.publishStatus = body.publishStatus;
    if (body.minSupportedVersion !== undefined) prod.minSupportedVersion = String(body.minSupportedVersion).slice(0, 20) || null;
    store.save();
    audit({ ...A({ action: 'apps.product_update', targetType: 'app_product', targetId: prod.id, targetName: prod.nameAr, reason: body.reason, before, after: { serviceStatus: prod.serviceStatus, publishStatus: prod.publishStatus } }) });
    return ok(res, { product: prod });
  }
  if (p === '/api/apps/flags' && req.method === 'GET') {
    const denied = requirePerms(['apps.read', 'apps.flags']); if (denied) return denied;
    return ok(res, { flags: store.data.apps.flags });
  }
  const flagMatch = p.match(/^\/api\/apps\/flags\/([^/]+)$/);
  if (flagMatch && req.method === 'PATCH') {
    const denied = requirePerms(['apps.flags']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const flag = store.data.apps.flags.find(x => x.id === flagMatch[1]);
    if (!flag) return fail(res, 404, 'flag_not_found');
    const before = { enabled: flag.enabled, rollout: flag.rollout };
    if (body.enabled !== undefined) flag.enabled = !!body.enabled;
    if (body.rollout && ['off', 'owner_only', 'vip_only', 'all'].includes(body.rollout)) flag.rollout = body.rollout;
    flag.updatedAt = nowIso(); flag.updatedBy = account.displayName;
    store.save();
    audit({ ...A({ action: 'apps.flag_update', targetType: 'feature_flag', targetId: flag.key, reason: body.reason, before, after: { enabled: flag.enabled, rollout: flag.rollout } }) });
    return ok(res, { flag });
  }

  // ================= الفريق والأدوار =================
  if (p === '/api/staff' && req.method === 'GET') {
    const denied = requirePerms(['staff.read']); if (denied) return denied;
    const items = store.data.accounts.filter(a => ['staff', 'owner'].includes(a.role)).map(a => ({ id: a.id, name: a.displayName, email: a.recoveryEmail, status: a.status, roles: a.role === 'owner' ? ['owner'] : [a.staffLevel || 'agent'], permissions: adminPerms(a), mfaEnabled: !!a.mfaSecret, createdAt: a.createdAt, lastLoginAt: a.lastLoginAt, activeSessions: sessions.activeSessions(a.id).length, isOwner: a.role === 'owner' }));
    return ok(res, paginate(items, q, 20));
  }
  if (p === '/api/staff' && req.method === 'POST') {
    const denied = requirePerms(['staff.write']); if (denied) return denied;
    if ((body.roles || []).includes('owner')) return fail(res, 400, 'owner_role_not_assignable');
    const sen = requireSensitive(); if (sen) return sen;
    const email = String(body.email || '').toLowerCase().trim();
    if (!email.includes('@')) return fail(res, 400, 'email_invalid');
    if (store.data.accounts.some(a => a.recoveryEmail === email)) return fail(res, 409, 'email_exists');
    if (!body.password || String(body.password).length < 10) return fail(res, 400, 'weak_password');
    const lvl = ['manager', 'operator', 'agent', 'auditor'].includes(body.roles?.[0]) ? body.roles[0] : 'agent';
    const { salt, hash } = cryptoCore.hashPassword(String(body.password));
    const rec = { id: store.nextId('emp', 3), username: String(body.username || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9_]/g, ''), role: 'staff', staffLevel: lvl, status: 'active', displayName: String(body.name || '').trim() || email.split('@')[0], recoveryEmail: email, passwordSalt: salt, passwordHash: hash, mfaSecret: cryptoCore.newTotpSecret(), createdAt: nowIso(), lastLoginAt: null };
    store.data.accounts.push(rec); store.save();
    audit({ ...A({ action: 'staff.create', targetType: 'staff', targetId: rec.id, targetName: rec.displayName, reason: body.reason, after: { email: rec.recoveryEmail, level: lvl } }) });
    return ok(res, { staff: { id: rec.id, name: rec.displayName, email: rec.recoveryEmail, roles: [lvl] }, mfaSetup: { secret: rec.mfaSecret, otpauth: `otpauth://totp/AYZR:${encodeURIComponent(rec.recoveryEmail)}?secret=${rec.mfaSecret}&issuer=AYZR` } });
  }
  const staffId = p.match(/^\/api\/staff\/([^/]+)$/);
  if (staffId && req.method === 'PATCH') {
    const denied = requirePerms(['staff.write']); if (denied) return denied;
    const target = store.data.accounts.find(a => a.id === staffId[1] && ['staff'].includes(a.role));
    if (!target) return fail(res, target && target.role === 'owner' ? 403 : 404, target && target.role === 'owner' ? 'owner_account_immutable' : 'staff_not_found');
    const sen = requireSensitive(); if (sen) return sen;
    const before = { status: target.status, staffLevel: target.staffLevel, displayName: target.displayName };
    if (body.name !== undefined) target.displayName = String(body.name).trim();
    if (body.roles !== undefined) { const lvl = body.roles[0]; if (!['manager', 'operator', 'agent', 'auditor'].includes(lvl)) return fail(res, 400, 'role_invalid'); target.staffLevel = lvl; }
    if (body.status !== undefined) { if (!['active', 'disabled'].includes(body.status)) return fail(res, 400, 'status_invalid'); target.status = body.status; if (body.status === 'disabled') sessions.revokeAccountSessions(target.id); }
    store.save();
    audit({ ...A({ action: 'staff.update', targetType: 'staff', targetId: target.id, targetName: target.displayName, reason: body.reason, before, after: { status: target.status, staffLevel: target.staffLevel } }) });
    return ok(res, { staff: { id: target.id, status: target.status, staffLevel: target.staffLevel } });
  }
  const staffSess = p.match(/^\/api\/staff\/([^/]+)\/terminate-sessions$/);
  if (staffSess && req.method === 'POST') {
    const denied = requirePerms(['staff.write', 'security.policies']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const target = store.data.accounts.find(a => a.id === staffSess[1] && a.role === 'staff');
    if (!target) return fail(res, 404, 'staff_not_found');
    const n = sessions.revokeAccountSessions(target.id);
    audit({ ...A({ action: 'staff.terminate_sessions', targetType: 'staff', targetId: target.id, targetName: target.displayName, reason: body.reason, before: { sessions: n }, after: { sessions: 0 } }) });
    return ok(res, { revoked: n });
  }
  if (p === '/api/roles' && req.method === 'GET') {
    const denied = requirePerms(['staff.read']); if (denied) return denied;
    const roles = [
      { id: 'owner', nameAr: 'المالك ROOT (خارج المصفوفة — محمي)', builtin: true, permissions: ['*'], membersCount: store.data.accounts.filter(a => a.role === 'owner').length },
      { id: 'manager', nameAr: 'مدير إداري', builtin: true, permissions: adminPerms({ role: 'staff', staffLevel: 'manager' }), membersCount: store.data.accounts.filter(a => a.staffLevel === 'manager').length },
      { id: 'operator', nameAr: 'مشغل', builtin: true, permissions: adminPerms({ role: 'staff', staffLevel: 'operator' }), membersCount: store.data.accounts.filter(a => a.staffLevel === 'operator').length },
      { id: 'agent', nameAr: 'موظف دعم', builtin: true, permissions: adminPerms({ role: 'staff', staffLevel: 'agent' }), membersCount: store.data.accounts.filter(a => a.staffLevel === 'agent').length },
      { id: 'auditor', nameAr: 'مراجع (قراءة فقط)', builtin: true, permissions: adminPerms({ role: 'staff', staffLevel: 'auditor' }), membersCount: store.data.accounts.filter(a => a.staffLevel === 'auditor').length },
      { id: 'analyst', nameAr: 'محلل', builtin: true, permissions: ['analyst.channel', 'analyst.publish', 'analyst.manage_rec', 'analyst.vip_chat', 'analyst.audience'], membersCount: store.data.accounts.filter(a => a.role === 'analyst').length },
    ];
    return ok(res, { permissions: require('../core/rbac').PERMISSIONS.concat(['users.read', 'users.write', 'users.suspend', 'subscriptions.pricing']), roles });
  }

  // ================= الأمان والتدقيق =================
  if (p === '/api/security/overview' && req.method === 'GET') {
    const denied = requirePerms(['security.read']); if (denied) return denied;
    const failed24 = store.data.loginHistory.filter(l => l.result === 'failed' && Date.now() - new Date(l.at) < DAY).length;
    return ok(res, {
      activeSessions: sessions.activeSessions('*').length,
      sessions: sessions.activeSessions('').concat([]).slice(0, 50).map(s => ({ sid: s.id.slice(0, 8), accountId: s.accountId, name: store.data.accounts.find(a => a.id === s.accountId)?.displayName, role: s.role, ip: s.ip, ua: s.ua, createdAt: s.createdAt, lastSeen: s.lastRefresh })),
      failedLogins24h: failed24,
      suspicious: failed24 >= 3 ? [{ detail: `${failed24} محاولات دخول فاشلة خلال 24 ساعة`, severity: failed24 >= 5 ? 'high' : 'medium' }] : [],
      mfaCoverage: Math.round(store.data.accounts.filter(a => ['owner', 'staff', 'analyst'].includes(a.role)).filter(a => a.mfaSecret).length / Math.max(1, store.data.accounts.filter(a => ['owner', 'staff', 'analyst'].includes(a.role)).length) * 100),
      auditChain: audit.verify(),
      policies: { mfaRequiredOwner: store.data.settings['security.mfa_required_owner']?.value ?? true, doubleApprovalThreshold: store.data.settings['security.double_approval_threshold_usdt']?.value ?? 500, sessionIdleMinutes: 30 },
    });
  }
  if (p === '/api/security/login-history' && req.method === 'GET') {
    const denied = requirePerms(['security.read']); if (denied) return denied;
    let list = store.data.loginHistory.slice();
    const result = q.get('result'); if (result && result !== 'all') list = list.filter(l => l.result === result);
    return ok(res, paginate(list, q, 20));
  }
  const sessRev = p.match(/^\/api\/security\/sessions\/([^/]+)\/revoke$/);
  if (sessRev && req.method === 'POST') {
    const denied = requirePerms(['security.policies']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const target = store.data.sessions.find(s => s.id.startsWith(sessRev[1]) && !s.revoked);
    if (!target) return fail(res, 404, 'session_not_found');
    if (target.role === 'owner' && account.role !== 'owner') return fail(res, 403, 'owner_session_immutable');
    sessions.revokeSession(target.id);
    audit({ ...A({ action: 'security.session_revoke', targetType: 'session', targetId: sessRev[1], targetName: target.accountId, reason: body.reason }) });
    return ok(res, { revoked: true });
  }
  if (p === '/api/security/audit' && req.method === 'GET') {
    const denied = requirePerms(['audit.view']); if (denied) return denied;
    const r = audit.read({ action: q.get('action') || undefined, actor: q.get('actor') || undefined, target: q.get('target') || undefined, result: q.get('result') || undefined, limit: Math.min(200, parseInt(q.get('pageSize') || '50', 10)), offset: (Math.max(1, parseInt(q.get('page') || '1', 10)) - 1) * 50 });
    return ok(res, { items: r.items, total: r.total, chain: audit.verify() });
  }
  if (p === '/api/security/audit/verify' && req.method === 'GET') {
    const denied = requirePerms(['audit.view']); if (denied) return denied;
    return ok(res, { chain: audit.verify(), rule: 'السجل Append-Only — محمي من التعديل والحذف' });
  }
  if (p === '/api/security/audit/export' && req.method === 'POST') {
    const denied = requirePerms(['audit.export']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    audit({ ...A({ action: 'audit.export', targetType: 'audit', reason: body.reason }) });
    return ok(res, { ok: true, hint: 'استخدم GET /api/security/audit/export.csv' });
  }
  if (p === '/api/security/audit/export.csv' && req.method === 'GET') {
    const denied = requirePerms(['audit.export']); if (denied) return denied;
    const r = audit.read({ limit: 5000 });
    return csvResponse(res, `ayzr-audit-${Date.now()}.csv`, ['Seq', 'At', 'Actor', 'Action', 'Target', 'Reason', 'Result', 'IP', 'App', 'Hash'], r.items.map(e => [e.seq, e.at, e.actorName, e.action, `${e.targetType || ''}:${e.targetId || ''}`, e.reason, e.result, e.ip, e.app, e.hash]));
  }

  // ================= الإعدادات =================
  if (p === '/api/settings' && req.method === 'GET') {
    const denied = requirePerms(['settings.read', 'overview.view']); if (denied) return denied;
    const grouped = {};
    for (const [k, v] of Object.entries(store.data.settings)) { grouped[v.category] = grouped[v.category] || []; grouped[v.category].push({ key: k, ...v, protected: PROTECTED_SETTINGS.includes(k) }); }
    return ok(res, { categories: grouped, protectedKeys: PROTECTED_SETTINGS, note: 'كل تغيير موثق مع القيمة السابقة والسبب' });
  }
  const setMatch = p.match(/^\/api\/settings\/([^/]+)$/);
  if (setMatch && req.method === 'PATCH') {
    const denied = requirePerms(['settings.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const key = setMatch[1];
    const entry = store.data.settings[key];
    if (!entry) return fail(res, 404, 'setting_not_found');
    if (PROTECTED_SETTINGS.includes(key)) return fail(res, 403, 'setting_protected', { rule: key === 'security.mfa_required_owner' ? 'MFA للمالك إلزامي وغير قابل للتعطيل' : 'مستويات الاشتراك الثلاثة معتمدة — لا مستوى Plus' });
    const before = entry.value;
    entry.history.unshift({ at: nowIso(), by: account.displayName, before, after: body.value, reason: body.reason });
    entry.history = entry.history.slice(0, 50);
    entry.value = body.value; entry.updatedAt = nowIso(); entry.updatedBy = account.displayName;
    store.save();
    audit({ ...A({ action: 'settings.update', targetType: 'settings', targetId: key, reason: body.reason, before, after: body.value }) });
    return ok(res, { key, value: entry.value, history: entry.history.slice(0, 5) });
  }

  // ================= العمليات =================
  if (p === '/api/ops/health' && req.method === 'GET') {
    const denied = requirePerms(['ops.read', 'overview.view']); if (denied) return denied;
    return ok(res, {
      services: [
        { id: 'central', nameAr: 'الخادم المركزي', status: 'operational', detail: `يعمل على ${cfg.HOST}:${cfg.PORT}` },
        { id: 'audit_chain', nameAr: 'سلسلة سجل التدقيق', status: audit.verify().valid ? 'operational' : 'critical', detail: `${audit.verify().entries} قيداً` },
        { id: 'ledger_chain', nameAr: 'سلسلة السجل المالي', status: ledger.verify().valid ? 'operational' : 'critical', detail: `${ledger.verify().entries} قيداً` },
        { id: 'notif_worker', nameAr: 'عامل الإشعارات', status: 'operational', detail: `طابور: ${store.data.notificationOutbox.filter(e => e.state !== 'done').length} حدث قيد المعالجة` },
      ],
      backups: store.data.backups.slice(0, 10), incidents: store.data.incidents,
      maintenance: { enabled: !!store.data.settings['ops.maintenance_mode']?.value, products: store.data.settings['ops.maintenance_products']?.value || [] },
      jobs: [{ nameAr: 'عامل الإشعارات', schedule: 'دوري (350ms)', lastStatus: 'operational' }],
    });
  }
  if (p === '/api/ops/backups/run' && req.method === 'POST') {
    const denied = requirePerms(['ops.backups']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    try {
      store.saveNow();
      const fs = require('fs'); const path = require('path');
      const dir = path.join(path.dirname(cfg.STORE_PATH), 'backups');
      fs.mkdirSync(dir, { recursive: true });
      const id = `bk-${Date.now().toString(36)}`;
      for (const f of [cfg.STORE_PATH, cfg.AUDIT_LOG_PATH, cfg.LEDGER_LOG_PATH, cfg.OUTBOX_PATH]) if (fs.existsSync(f)) fs.copyFileSync(f, path.join(dir, `${id}-${path.basename(f)}`));
      const rec = { id, at: nowIso(), status: 'success', sizeBytes: fs.statSync(cfg.STORE_PATH).size, destination: 'local data/backups (نسخة حقيقية محلية)', durationSec: 1, restoreTested: false, by: account.displayName };
      store.data.backups.unshift(rec); store.save();
      audit({ ...A({ action: 'ops.backup_run', targetType: 'backup', targetId: id, reason: body.reason, after: { sizeBytes: rec.sizeBytes } }) });
      return ok(res, { backup: rec });
    } catch (e) { return fail(res, 500, 'backup_failed', { detail: e.message }); }
  }
  if (p === '/api/ops/maintenance' && req.method === 'POST') {
    const denied = requirePerms(['ops.maintenance']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const setMode = store.data.settings['ops.maintenance_mode'] || (store.data.settings['ops.maintenance_mode'] = { value: false, category: 'ops', history: [] });
    const before = { enabled: !!setMode.value };
    setMode.value = !!body.enabled;
    setMode.updatedAt = nowIso(); setMode.updatedBy = account.displayName;
    setMode.history.unshift({ at: nowIso(), by: account.displayName, before: before.enabled, after: setMode.value, reason: body.reason });
    store.save();
    audit({ ...A({ action: 'ops.maintenance', targetType: 'settings', targetId: 'ops.maintenance_mode', reason: body.reason, before, after: { enabled: setMode.value, products: body.products || [] }, note: 'التطبيق على مستخدمي المنتجات يتطلب وسيط الإشعارات عند النشر' }) });
    return ok(res, { maintenance: { enabled: setMode.value, products: body.products || [] } });
  }

  return null;
};

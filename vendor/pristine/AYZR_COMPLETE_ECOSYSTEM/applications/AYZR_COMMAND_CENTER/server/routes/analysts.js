'use strict';
/**
 * إدارة المحللين والتوصيات.
 * • تعطيل/إخفاء محلل لا يحذف سجلات توصياته السابقة أبداً — الحالة فقط تتغير ويُوثق.
 * • أي إجراء إداري على توصية (إغلاق إداري/ملاحظة) يكون ضمن صلاحية واضحة مع تسجيل السبب والنتيجة في سجل أحداث التوصية نفسها.
 */
'use strict';

const { ok, fail, paginate } = require('../lib/http');

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account } = ctx;

  // ---------- المحللون ----------
  if (p === '/api/analysts' && req.method === 'GET') {
    const denied = requirePerms(['analysts.read']); if (denied) return denied;
    let list = store.data.analysts.slice();
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(a => a.status === status);
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(a => (a.name + a.email).toLowerCase().includes(s));
    return ok(res, paginate(list.map(a => ({
      ...a,
      recommendationsCount: store.data.recommendations.filter(r => r.analystId === a.id).length,
      activeCount: store.data.recommendations.filter(r => r.analystId === a.id && r.status === 'active').length,
      winsCount: store.data.recommendations.filter(r => r.analystId === a.id && (r.result || '').includes('achieved')).length,
    })), q));
  }

  if (p === '/api/analysts' && req.method === 'POST') {
    const denied = requirePerms(['analysts.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const email = String(body.email || '').trim().toLowerCase();
    if (!email.includes('@')) return fail(res, 400, 'email_invalid');
    if (store.data.analysts.some(a => a.email === email)) return fail(res, 409, 'email_exists');
    const rec = {
      id: `an-${200 + store.data.analysts.length + 1}`, name: String(body.name || '').trim(),
      displayNameAr: String(body.displayNameAr || body.name || '').trim(), email, status: 'active',
      vipChannel: !!body.vipChannel, permissions: body.permissions || [],
      joinedAt: new Date().toISOString(), lastActivity: null, successRate: 0, recommendationsCount: 0,
    };
    store.data.analysts.push(rec); store.save();
    audit({ action: 'analysts.create', result: 'success', targetType: 'analyst', targetId: rec.id, targetName: rec.displayNameAr, reason: body.reason, after: { email: rec.email, vipChannel: rec.vipChannel, permissions: rec.permissions }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { analyst: rec });
  }

  const anMatch = p.match(/^\/api\/analysts\/([^/]+)$/);
  if (anMatch && req.method === 'GET') {
    const denied = requirePerms(['analysts.read']); if (denied) return denied;
    const a = store.data.analysts.find(x => x.id === anMatch[1]);
    if (!a) return fail(res, 404, 'analyst_not_found');
    const recs = store.data.recommendations.filter(r => r.analystId === a.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    return ok(res, {
      analyst: a, recommendations: recs,
      performance: {
        total: recs.length, active: recs.filter(r => r.status === 'active').length,
        achieved: recs.filter(r => (r.result || '').includes('achieved')).length,
        stoppedOut: recs.filter(r => r.status === 'closed_sl').length,
        winRate: recs.filter(r => r.status !== 'active').length ? Math.round((recs.filter(r => (r.result || '').includes('achieved')).length / recs.filter(r => r.status !== 'active').length) * 100) : 0,
      },
      audit: audit.read({ target: a.id, limit: 20 }).items,
    });
  }

  if (anMatch && req.method === 'PATCH') {
    const denied = requirePerms(['analysts.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const a = store.data.analysts.find(x => x.id === anMatch[1]);
    if (!a) return fail(res, 404, 'analyst_not_found');
    const before = { status: a.status, vipChannel: a.vipChannel, permissions: a.permissions, displayNameAr: a.displayNameAr };
    if (body.status !== undefined) { if (!['active', 'suspended', 'hidden'].includes(body.status)) return fail(res, 400, 'status_invalid'); a.status = body.status; }
    if (body.vipChannel !== undefined) a.vipChannel = !!body.vipChannel;
    if (body.permissions !== undefined) a.permissions = body.permissions;
    if (body.displayNameAr !== undefined) a.displayNameAr = String(body.displayNameAr).trim();
    store.save();
    audit({ action: 'analysts.update', result: 'success', targetType: 'analyst', targetId: a.id, targetName: a.displayNameAr, reason: body.reason, before, after: { status: a.status, vipChannel: a.vipChannel, permissions: a.permissions }, actorName: account.name, actorIsOwner: !!account.isOwner, note: 'تعطيل المحلل لا يحذف سجلات توصياته' });
    return ok(res, { analyst: a });
  }

  // ---------- التوصيات ----------
  if (p === '/api/recommendations' && req.method === 'GET') {
    const denied = requirePerms(['recommendations.read']); if (denied) return denied;
    let list = store.data.recommendations.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const status = q.get('status');
    if (status && status !== 'all') {
      if (status === 'completed') list = list.filter(r => ['completed', 'manual_closed', 'closed_sl'].includes(r.status));
      else if (status === 'closed') list = list.filter(r => ['closed_sl', 'manual_closed'].includes(r.status));
      else list = list.filter(r => r.status === status);
    }
    const analystId = q.get('analystId'); if (analystId) list = list.filter(r => r.analystId === analystId);
    const dir = q.get('direction'); if (dir && dir !== 'all') list = list.filter(r => r.direction === dir);
    const audience = q.get('audience'); if (audience && audience !== 'all') list = list.filter(r => r.audience === audience);
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(r => r.id.toLowerCase().includes(s) || r.symbol.toLowerCase().includes(s));
    const withNames = list.map(r => ({ ...r, analystName: store.data.analysts.find(a => a.id === r.analystId)?.displayNameAr || r.analystId }));
    return ok(res, paginate(withNames, q));
  }

  const recMatch = p.match(/^\/api\/recommendations\/([^/]+)$/);
  if (recMatch && req.method === 'GET') {
    const denied = requirePerms(['recommendations.read']); if (denied) return denied;
    const r = store.data.recommendations.find(x => x.id === recMatch[1]);
    if (!r) return fail(res, 404, 'recommendation_not_found');
    audit({ action: 'recommendations.view', result: 'success', targetType: 'recommendation', targetId: r.id, reason: 'مراجعة توصية وسجل أحداثها' });
    return ok(res, { recommendation: r, analystName: store.data.analysts.find(a => a.id === r.analystId)?.displayNameAr || r.analystId, audit: audit.read({ target: r.id, limit: 15 }).items });
  }

  if (recMatch && req.method === 'POST') {
    const denied = requirePerms(['recommendations.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const r = store.data.recommendations.find(x => x.id === recMatch[1]);
    if (!r) return fail(res, 404, 'recommendation_not_found');
    if (r.status === 'active' && body.action === 'admin_close') {
      const before = r.status;
      r.status = 'manual_closed'; r.closedAt = new Date().toISOString(); r.result = `admin_close: ${body.outcome || 'إغلاق إداري'}`;
      r.events.push({ text: 'admin_closed', at: new Date().toISOString(), by: account.name, reason: body.reason });
      store.save();
      audit({ action: 'recommendations.admin_close', result: 'success', targetType: 'recommendation', targetId: r.id, reason: body.reason, before, after: r.status, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { recommendation: r });
    }
    if (body.action === 'admin_note') {
      r.events.push({ text: 'admin_note', at: new Date().toISOString(), by: account.name, note: String(body.note || body.reason).slice(0, 300) });
      store.save();
      audit({ action: 'recommendations.admin_note', result: 'success', targetType: 'recommendation', targetId: r.id, reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { recommendation: r });
    }
    return fail(res, 400, 'unknown_action', { allowed: ['admin_close', 'admin_note'] });
  }

  return null;
};

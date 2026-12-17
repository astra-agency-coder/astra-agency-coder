'use strict';
/**
 * وحدة الدعم: لوحة الدعم، التذاكر والمحادثات، قوالب الردود، أداء الفريق.
 * الملاحظات الداخلية (author=note) منفصلة تماماً عن رسائل المستخدم ولا تُعاد إلا للإدارة.
 * عند ضبط الربط بالـBackend الحالي تُجلب التذاكر الحية منه (نفس عقد support API).
 */
'use strict';

const { ok, fail, paginate } = require('../lib/http');
const upstream = require('../lib/upstream');

function ticketView(store, t) {
  const u = store.data.users.find(x => x.id === t.userId);
  const msgs = store.data.ticketMessages[t.id] || [];
  return { ...t, userName: u?.name || t.userId, userPublicId: u?.publicId || null, lastMessage: msgs.filter(m => m.author !== 'note').slice(-1)[0]?.body || null, messagesCount: msgs.filter(m => m.author !== 'note').length, notesCount: msgs.filter(m => m.author === 'note').length };
}

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account } = ctx;

  if (p === '/api/support/dashboard' && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    const tickets = store.data.tickets;
    const dayMs = 86400000;
    let firstResponseSum = 0, firstResponseCount = 0;
    for (const t of tickets) {
      const firstStaff = (store.data.ticketMessages[t.id] || []).find(m => m.author === 'staff');
      if (firstStaff) { firstResponseSum += (new Date(firstStaff.createdAt) - new Date(t.createdAt)) / 60000; firstResponseCount++; }
    }
    return ok(res, {
      open: tickets.filter(t => ['new', 'open'].includes(t.status)).length,
      new: tickets.filter(t => t.status === 'new').length,
      waitingStaff: tickets.filter(t => t.status === 'waiting_staff').length,
      waitingUser: tickets.filter(t => t.status === 'waiting_user').length,
      closed: tickets.filter(t => t.status === 'closed').length,
      highPriority: tickets.filter(t => t.priority === 'high' && t.status !== 'closed').length,
      slaBreached: tickets.filter(t => ['new', 'open'].includes(t.status) && Date.now() - new Date(t.createdAt) > 8 * 3600000).length,
      avgFirstResponseMin: firstResponseCount ? Math.round(firstResponseSum / firstResponseCount) : null,
      dataSource: upstream.upstreamConfigured() ? 'upstream_live' : 'reference_store',
    });
  }

  if (p === '/api/support/tickets' && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    let list = store.data.tickets.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(t => ticketView(store, t));
    const st = q.get('status'); if (st && st !== 'all') list = list.filter(t => t.status === st);
    const pr = q.get('priority'); if (pr && pr !== 'all') list = list.filter(t => t.priority === pr);
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(t => [t.id, t.subject, t.userName, t.userPublicId].some(v => v && String(v).toLowerCase().includes(s)));
    return ok(res, paginate(list, q));
  }

  const tkMatch = p.match(/^\/api\/support\/tickets\/([^/]+)(\/(messages|notes|assign|status))?$/);
  if (tkMatch && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    const t = store.data.tickets.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const msgs = store.data.ticketMessages[t.id] || [];
    audit({ action: 'tickets.view', result: 'success', targetType: 'ticket', targetId: t.id, reason: 'فتح تذكرة في مركز القيادة' });
    return ok(res, { ticket: ticketView(store, t), messages: msgs.map(m => ({ ...m, internal: m.author === 'note' })) });
  }

  if (tkMatch && req.method === 'POST') {
    const t = store.data.tickets.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const action = tkMatch[3];
    const nowIso = new Date().toISOString();

    if (action === 'messages') {
      const denied = requirePerms(['tickets.reply']); if (denied) return denied;
      if (!body.body || String(body.body).trim().length < 2) return fail(res, 400, 'body_required');
      const msg = { id: `m-${Date.now()}`, author: 'staff', body: String(body.body).slice(0, 4000), createdAt: nowIso, authorName: account.name };
      (store.data.ticketMessages[t.id] = store.data.ticketMessages[t.id] || []).push(msg);
      t.updatedAt = nowIso; t.status = 'waiting_user';
      store.save();
      audit({ action: 'tickets.reply', result: 'success', targetType: 'ticket', targetId: t.id, targetName: ticketView(store, t).userName, reason: String(body.body).slice(0, 80), actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { message: msg, ticket: ticketView(store, t) });
    }
    if (action === 'notes') {
      const denied = requirePerms(['tickets.internal_notes']); if (denied) return denied;
      if (!body.body || String(body.body).trim().length < 2) return fail(res, 400, 'body_required');
      const note = { id: `n-${Date.now()}`, author: 'note', body: String(body.body).slice(0, 4000), createdAt: nowIso, authorName: account.name };
      (store.data.ticketMessages[t.id] = store.data.ticketMessages[t.id] || []).push(note);
      t.updatedAt = nowIso;
      store.save();
      audit({ action: 'tickets.internal_note', result: 'success', targetType: 'ticket', targetId: t.id, reason: String(body.body).slice(0, 80), actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { message: note, note: 'ملاحظة داخلية — لا تظهر للمستخدم أبداً', ticket: ticketView(store, t) });
    }
    if (action === 'assign') {
      const denied = requirePerms(['tickets.assign']); if (denied) return denied;
      const target = body.assigneeId === 'unassigned' ? null : (store.data.staff.find(x => x.id === (body.assigneeId || account.id)) || { id: account.id, name: account.name });
      const before = t.assigneeName;
      t.assigneeId = target?.id || null; t.assigneeName = target?.name || null; t.updatedAt = nowIso;
      store.save();
      audit({ action: 'tickets.assign', result: 'success', targetType: 'ticket', targetId: t.id, reason: body.reason || `إعادة تعيين من ${before || 'غير معينة'}`, before: { assignee: before }, after: { assignee: t.assigneeName }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { ticket: ticketView(store, t) });
    }
    if (action === 'status') {
      const denied = requirePerms(['tickets.change_status']); if (denied) return denied;
      const allowed = ['new', 'open', 'waiting_staff', 'waiting_user', 'closed'];
      if (!allowed.includes(body.status)) return fail(res, 400, 'status_invalid', { allowed });
      const before = t.status;
      t.status = body.status; t.updatedAt = nowIso;
      store.save();
      audit({ action: 'tickets.change_status', result: 'success', targetType: 'ticket', targetId: t.id, reason: body.reason || `تغيير حالة من ${before}`, before, after: t.status, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { ticket: ticketView(store, t) });
    }
    return fail(res, 400, 'unknown_action');
  }

  // ---------- قوالب ردود الدعم ----------
  if (p === '/api/support/templates' && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    return ok(res, { items: store.data.templates });
  }
  if (p === '/api/support/templates' && req.method === 'POST') {
    const denied = requirePerms(['notifications.templates']); if (denied) return denied;
    if (!body.title || !body.body) return fail(res, 400, 'title_and_body_required');
    const rec = { id: `t-${Date.now()}`, title: String(body.title).slice(0, 120), body: String(body.body).slice(0, 2000) };
    store.data.templates.push(rec); store.save();
    audit({ action: 'templates.create', result: 'success', targetType: 'template', targetId: rec.id, reason: body.reason || 'إضافة قالب رد', actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { template: rec });
  }
  const tplMatch = p.match(/^\/api\/support\/templates\/([^/]+)$/);
  if (tplMatch && req.method === 'PATCH') {
    const denied = requirePerms(['notifications.templates']); if (denied) return denied;
    const t = store.data.templates.find(x => x.id === tplMatch[1]);
    if (!t) return fail(res, 404, 'template_not_found');
    const before = { title: t.title, body: t.body };
    if (body.title !== undefined) t.title = String(body.title).slice(0, 120);
    if (body.body !== undefined) t.body = String(body.body).slice(0, 2000);
    store.save();
    audit({ action: 'templates.update', result: 'success', targetType: 'template', targetId: t.id, reason: body.reason || 'تعديل قالب', before, after: { title: t.title, body: t.body }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { template: t });
  }

  // ---------- أداء الدعم ----------
  if (p === '/api/support/performance' && req.method === 'GET') {
    const denied = requirePerms(['reports.view', 'tickets.view']); if (denied) return denied;
    const agents = store.data.staff.filter(s => (s.roles || []).some(r => ['support_agent', 'support_manager', 'super_admin'].includes(r)));
    const rows = agents.map(s => {
      const mine = store.data.tickets.filter(t => t.assigneeId === s.id);
      let respSum = 0, respCount = 0;
      for (const t of mine) {
        const firstStaff = (store.data.ticketMessages[t.id] || []).find(m => m.author === 'staff' && m.authorName === s.name);
        if (firstStaff) { respSum += (new Date(firstStaff.createdAt) - new Date(t.createdAt)) / 60000; respCount++; }
      }
      return { id: s.id, name: s.name, status: s.status, assigned: mine.length, closed: mine.filter(t => t.status === 'closed').length, open: mine.filter(t => t.status !== 'closed').length, notes: mine.reduce((a, t) => a + (store.data.ticketMessages[t.id] || []).filter(m => m.author === 'note' && m.authorName === s.name).length, 0), avgFirstResponseMin: respCount ? Math.round(respSum / respCount) : null };
    });
    return ok(res, { items: rows });
  }

  return null;
};

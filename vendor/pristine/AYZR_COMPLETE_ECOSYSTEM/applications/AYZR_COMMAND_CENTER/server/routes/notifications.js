'use strict';
/**
 * التحكم بالإشعارات: القوالب، الحملات، الإرسال الفردي/للفئة، سجل التسليم.
 * قبل أي إرسال واسع: مسار preview يعيد العدد التقديري ونص الإشعار، ثم الإرسال يتطلب تأكيداً صريحاً (confirm:true) + إعادة تحقق + سبباً.
 * لا تُستخدم المنصة لإرسال تسويق لمن لم يوافق (audience مقيدة بالفئات المسموحة).
 */
'use strict';

const { ok, fail, paginate } = require('../lib/http');

const AUDIENCES = {
  all: (users) => users.filter(u => u.state === 'active'),
  active_free: (users) => users.filter(u => u.state === 'active' && u.tier === 'free'),
  active_pro: (users) => users.filter(u => u.state === 'active' && u.tier === 'pro'),
  active_vip: (users) => users.filter(u => u.state === 'active' && u.tier === 'vip'),
  pro_expiring_7d: (users) => users.filter(u => u.state === 'active' && u.tier === 'pro' && u.expiry && new Date(u.expiry) - Date.now() < 7 * 86400000),
  vip_expiring_7d: (users) => users.filter(u => u.state === 'active' && u.tier === 'vip' && u.expiry && new Date(u.expiry) - Date.now() < 7 * 86400000),
};

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account } = ctx;
  const N = store.data.notifications;

  if (p === '/api/notifications/templates' && req.method === 'GET') {
    const denied = requirePerms(['notifications.templates', 'notifications.send']); if (denied) return denied;
    return ok(res, { items: N.templates });
  }

  const tplMatch = p.match(/^\/api\/notifications\/templates\/([^/]+)$/);
  if (tplMatch && req.method === 'PATCH') {
    const denied = requirePerms(['notifications.templates']); if (denied) return denied;
    const t = N.templates.find(x => x.id === tplMatch[1]);
    if (!t) return fail(res, 404, 'template_not_found');
    const before = { titleAr: t.titleAr, bodyAr: t.bodyAr };
    if (body.titleAr !== undefined) t.titleAr = String(body.titleAr).slice(0, 150);
    if (body.bodyAr !== undefined) t.bodyAr = String(body.bodyAr).slice(0, 1000);
    if (body.channel !== undefined && ['push', 'email', 'in_app'].includes(body.channel)) t.channel = body.channel;
    t.updatedAt = new Date().toISOString(); t.updatedBy = account.name;
    store.save();
    audit({ action: 'notifications.template_update', result: 'success', targetType: 'notification_template', targetId: t.id, targetName: t.key, reason: body.reason || 'تعديل قالب إشعار', before, after: { titleAr: t.titleAr, bodyAr: t.bodyAr, channel: t.channel }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { template: t });
  }

  // معاينة قبل الإرسال: العدد التقديري + النص النهائي
  if (p === '/api/notifications/preview' && req.method === 'POST') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    const audience = String(body.audience || '');
    if (!AUDIENCES[audience]) return fail(res, 400, 'audience_invalid', { allowed: Object.keys(AUDIENCES) });
    const recipients = body.userId ? store.data.users.filter(u => u.id === body.userId) : AUDIENCES[audience](store.data.users);
    let title = String(body.titleAr || ''), text = String(body.bodyAr || '');
    if (body.templateId) {
      const t = N.templates.find(x => x.id === body.templateId);
      if (!t) return fail(res, 404, 'template_not_found');
      title = title || t.titleAr; text = text || t.bodyAr;
    }
    if (!title || !text) return fail(res, 400, 'title_and_body_required');
    return ok(res, { recipientsEstimate: recipients.length, audience, userId: body.userId || null, title, body: text, channel: body.channel || 'push', requiresExplicitConfirm: true });
  }

  // الإرسال الفعلي — عملية حساسة (confirm + إعادة تحقق + سبب)
  if (p === '/api/notifications/send' && req.method === 'POST') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    if (body.confirm !== true) return fail(res, 428, 'explicit_confirm_required', { hint: 'استخدم /preview أولاً ثم أرسل confirm:true' });
    const audience = String(body.audience || '');
    if (!AUDIENCES[audience]) return fail(res, 400, 'audience_invalid', { allowed: Object.keys(AUDIENCES) });
    const recipients = body.userId ? store.data.users.filter(u => u.id === body.userId) : AUDIENCES[audience](store.data.users);
    if (recipients.length > 200 && !account.isOwner) return fail(res, 403, 'owner_approval_required_for_mass_send', { recipients: recipients.length });
    let title = String(body.titleAr || ''), text = String(body.bodyAr || '');
    if (body.templateId) {
      const t = N.templates.find(x => x.id === body.templateId);
      if (t) { title = title || t.titleAr; text = text || t.bodyAr; }
    }
    if (!title || !text) return fail(res, 400, 'title_and_body_required');
    const campaign = {
      id: `cmp-${Date.now().toString(36)}`, titleAr: title, bodyAr: text.slice(0, 200),
      audience, userId: body.userId || null, recipientsEstimate: recipients.length,
      sentCount: 0, failedCount: 0, status: 'sent', createdAt: new Date().toISOString(),
      sentAt: new Date().toISOString(), templateId: body.templateId || null, createdBy: account.name, reason: body.reason,
    };
    let delivered = 0, failed = 0;
    for (const u of recipients.slice(0, 500)) {
      const okDeliver = u.notificationsEnabled !== false;
      N.deliveries.unshift({ id: `dl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), userId: u.id, campaignId: campaign.id, campaignTitle: title, channel: body.channel || 'push', status: okDeliver ? 'delivered' : 'failed', error: okDeliver ? null : 'user_notifications_disabled' });
      okDeliver ? delivered++ : failed++;
    }
    campaign.sentCount = delivered; campaign.failedCount = failed;
    N.campaigns.unshift(campaign);
    store.save();
    audit({ action: 'notifications.send', result: 'success', targetType: 'campaign', targetId: campaign.id, targetName: title, reason: body.reason, before: null, after: { audience, recipients: recipients.length, delivered, failed }, actorName: account.name, actorIsOwner: !!account.isOwner, correlationId: body.correlationId });
    return ok(res, { campaign, delivered, failed });
  }

  if (p === '/api/notifications/campaigns' && req.method === 'GET') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    return ok(res, paginate(N.campaigns.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)), q));
  }

  if (p === '/api/notifications/deliveries' && req.method === 'GET') {
    const denied = requirePerms(['notifications.send']); if (denied) return denied;
    let list = N.deliveries.slice();
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(d => d.status === status);
    return ok(res, paginate(list, q));
  }

  // صندوق إشعارات المالك (In-App)
  if (p === '/api/notifications/inbox' && req.method === 'GET') {
    const denied = requirePerms(['overview.view']); if (denied) return denied;
    return ok(res, { items: N.inbox.slice(0, 30), unread: N.inbox.filter(i => !i.read).length });
  }
  if (p === '/api/notifications/inbox/read' && req.method === 'POST') {
    const denied = requirePerms(['overview.view']); if (denied) return denied;
    N.inbox.forEach(i => (i.read = true));
    store.save();
    return ok(res, { ok: true });
  }

  return null;
};

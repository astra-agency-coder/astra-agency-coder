'use strict';
/**
 * بوابة AYZR Analyst — العقد المستخرج من كود التطبيق (analyst/lib/core/config/app_config.dart):
 * /auth/login (دخول بدور محلل) • /analyst/channel (قناة ≤4000 حرف) • /analyst/audience
 * /analyst/recommendations (نشر) + /:id (hit-target|secure|targets|hit-sl|close|boost)
 * /analyst/vip/conversations (+ رسائل) — كل إجراء يمر من الخادم ويصدر أحداثاً مركزية.
 */
'use strict';

const { ok, fail, paginate } = require('../core/http');
const { requireRole, nowIso } = require('./common');
const recService = require('../modules/recommendations/service');
const { validateUsername } = require('../core/validate');
const loc = require('../modules/localization/service');

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, notify, ws } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';

  // دخول المحلل — نفس /auth/login المركزي لكن الدور يُتحقق هنا
  if (p === '/analyst/me' && req.method === 'GET') {
    const { requireRole } = require('./common');
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    return ok(res, { user: { id: c.account.id, name: c.account.displayName, username: c.account.username, role: 'analyst', tier: 'analyst' } });
  }

  // القناة: عناصر مختلطة (رسائل المحلل) ≤ 4000 حرف
  if (p === '/analyst/channel' && req.method === 'GET') {
    const c = requireRole(req, res, ['analyst', 'owner', 'trader'], store);
    if (!c) return null;
    const viewerLang = (store.data.users.find(x => x.id === c.account.id) || {}).language || 'ar';
    const items = store.data.channelMessages.slice(0, 50).map(m => {
      const loc1 = loc.resolve(m.id, viewerLang);
      return { id: m.id, kind: 'message', text: loc1.text || m.text, text_original: m.text, translation_status: loc1.translationStatus, analyst_name: m.analystName, audiences: m.audiences, created_at: m.createdAt };
    });
    const recs = store.data.recommendations.slice(0, 20).map(r => ({ id: r.id, kind: 'recommendation', direction: r.direction, entry: r.entry, symbol: r.symbol, created_at: r.createdAt, status: r.status }));
    return ok(res, { items: [...items, ...recs].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 60) });
  }
  const chEdit = p.match(/^\/analyst\/channel\/messages\/([^/]+)$/);
  if (chEdit && req.method === 'PATCH') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const m = store.data.channelMessages.find(x => x.id === chEdit[1]);
    if (!m) return fail(res, 404, 'not_found');
    if (m.analystId !== c.account.id && c.account.role !== 'owner') return fail(res, 403, 'not_author');
    const text = String(body.text || '').slice(0, 4000);
    if (!text.trim()) return fail(res, 400, 'text_required');
    const before = m.text;
    m.text = text; m.editedAt = nowIso();
    store.save();
    // hash مختلف → إصدار ترجمة جديد تلقائياً داخل ensureTranslations
    try { loc.ensureTranslations({ contentId: m.id, type: 'channel_message', sourceText: text, correlationId: m.id }); } catch { }
    audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.channel_message_edit', targetType: 'channel_message', targetId: m.id, before: { text: before.slice(0, 80) }, after: { text: text.slice(0, 80) }, ip, ua, app: 'analyst' });
    return ok(res, { id: m.id, text, edited_at: m.editedAt });
  }
  if (p === '/analyst/channel/message' && req.method === 'POST') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const text = String(body.text || '').slice(0, 4000);
    if (!text.trim()) return fail(res, 400, 'text_required');
    if (String(body.text || '').length > 4000) return fail(res, 400, 'channel_message_too_long', { max: 4000 });
    const audiences = Array.isArray(body.audiences) && body.audiences.length ? body.audiences.slice(0, 3) : ['all'];
    const m = { id: store.nextId('cm', 3), analystId: c.account.id, analystName: c.account.displayName || c.account.username, text, audiences, createdAt: nowIso() };
    store.data.channelMessages.unshift(m);
    store.save();
    // التوطين: الرسالة تُترجم خلفياً لكل لغة مفعّلة — النشر لا ينتظر (قسم 2)
    try { loc.ensureTranslations({ contentId: m.id, type: 'channel_message', sourceText: text, correlationId: m.id }); } catch { }
    // إشعار الجمهور المستهدف + بث حي (النص يُحل بلغة كل مستخدم قبل الدفع)
    const targets = store.data.users.filter(u => u.state === 'active').filter(u => audiences.includes('all') || (audiences.includes('pro') && u.tier === 'pro') || (audiences.includes('vip') && u.tier === 'vip')).map(u => u.id);
    notify.emit('analyst_message', { accountIds: targets }, {
      titleAr: `رسالة من ${m.analystName}`,
      bodyAr: text.slice(0, 120),
      payload: { messageId: m.id }, deepLink: 'ayzr://channel',
      templateArgs: { analyst: m.analystName }, previewContentId: m.id,
      idempotencyKey: `channel_msg:${m.id}`, correlationId: m.id,
    });
    // بث محلي فوري (العربي والأصل) + إعادة بث بلغة كل مستخدم فور جهوزية الترجمات
    const buildChannelPayload = (lang) => {
      const r1 = lang === 'ar' ? { text, translationStatus: 'source' } : loc.resolve(m.id, lang);
      return { kind: 'channel', text: (lang === 'ar' || r1.translationStatus !== 'completed') ? text : r1.text, text_original: text, translation_status: lang === 'ar' ? 'source' : r1.translationStatus, analyst: m.analystName, created_at: m.createdAt };
    };
    ws.broadcastLocalized('chat:vip:message', buildChannelPayload, { room: 'traders' });
    try { loc.whenCompleted(m.id, (doneLang) => { if (doneLang !== 'ar') ws.broadcastLocalized('chat:vip:message', buildChannelPayload, { room: 'traders' }); }); } catch { }
    audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.channel_message', targetType: 'channel_message', targetId: m.id, reason: `audiences=${audiences.join(',')}`, ip, ua, app: 'analyst' });
    return ok(res, { id: m.id, text, created_at: m.createdAt });
  }

  // الجمهور المستهدف للمحلل (A03)
  if (p === '/analyst/audience' && req.method === 'GET') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    return ok(res, { audiences: c.account.audiencePreference || ['all'] });
  }
  if (p === '/analyst/audience' && req.method === 'PUT') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const segments = Array.isArray(body.audiences) ? body.audiences.filter(a => ['all', 'pro', 'vip'].includes(a)) : ['all'];
    c.account.audiencePreference = segments.length ? segments : ['all'];
    store.save();
    audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.audience_set', targetType: 'settings', after: { audiences: c.account.audiencePreference }, ip, ua, app: 'analyst' });
    return ok(res, { audiences: c.account.audiencePreference });
  }

  // نشر توصية (A02)
  if (p === '/analyst/recommendations' && req.method === 'POST') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const entry = Number(body.entry);
    if (!isFinite(entry) || entry <= 0) return fail(res, 400, 'entry_required');
    if (!['BUY', 'SELL'].includes(String(body.direction || '').toUpperCase())) return fail(res, 400, 'direction_invalid');
    const rec = recService.publish(store, notify, ws, c.account, {
      symbol: body.symbol, direction: String(body.direction || 'BUY').toUpperCase(),
      entry, tp1: body.tp1, tp2: body.tp2, tp3: body.tp3, sl: body.sl,
      audiences: body.audiences, note: body.note,
    }, { ip, ua });
    audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.publish_rec', targetType: 'recommendation', targetId: rec.id, after: { direction: rec.direction, entry: rec.entry, audience: rec.audience }, ip, ua, app: 'analyst' });
    return ok(res, { id: rec.id, symbol: rec.symbol, direction: rec.direction, status: rec.status, created_at: rec.createdAt, watermark: rec.watermark, entry: rec.entry, tp1: rec.tp1, tp2: rec.tp2, tp3: rec.tp3, sl: rec.sl, audiences: rec.audiencesRaw });
  }

  const recIdMatch = p.match(/^\/analyst\/recommendations\/([^/]+)$/);
  if (recIdMatch && req.method === 'GET') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const r = store.data.recommendations.find(x => x.id === recIdMatch[1]);
    if (!r) return fail(res, 404, 'not_found');
    return ok(res, { ...r, timeline: r.timeline || [] });
  }

  const recAction = p.match(/^\/analyst\/recommendations\/([^/]+)\/(hit-target|secure|targets|hit-sl|close|boost)$/);
  if (recAction) {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const r = store.data.recommendations.find(x => x.id === recAction[1]);
    if (!r) return fail(res, 404, 'not_found');
    const action = recAction[2];

    if (action === 'hit-target') {
      const n = parseInt(body.target, 10);
      if (![1, 2, 3].includes(n)) return fail(res, 400, 'target_invalid', { allowed: [1, 2, 3] });
      if (r.status === 'sl' || r.status === 'closed') return fail(res, 409, 'rec_closed');
      const kind = `tp${n}`;
      recService.applyUpdate(store, notify, ws, r, kind, { price: n === 1 ? r.tp1 : n === 2 ? r.tp2 : r.tp3, label: `TP${n}` });
      audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: `analyst.tp${n}`, targetType: 'recommendation', targetId: r.id, ip, ua, app: 'analyst' });
      return ok(res, { id: r.id, status: r.status, timeline: r.timeline });
    }
    if (action === 'secure') {
      recService.applyUpdate(store, notify, ws, r, 'be_secured', { price: body.price || r.entry, label: 'تأمين الصفقة', detail: `SL → BE @ ${body.price || r.entry}` });
      audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.secure', targetType: 'recommendation', targetId: r.id, after: { securedAt: r.securedAt }, ip, ua, app: 'analyst' });
      return ok(res, { id: r.id, status: 'be_secured', secured_at: r.securedAt, timeline: r.timeline });
    }
    if (action === 'targets') {
      for (const [k, v] of Object.entries({ tp1: body.tp1, tp2: body.tp2, tp3: body.tp3, sl: body.sl })) {
        if (v !== undefined) { if (!isFinite(Number(v))) return fail(res, 400, 'target_invalid'); r[k] = Number(v); }
      }
      recService.applyUpdate(store, notify, ws, r, 'active', { label: 'تعديل الأهداف', detail: 'حدّث المحلل الأهداف والوقف' });
      r.status = 'active';
      store.save();
      audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.edit_targets', targetType: 'recommendation', targetId: r.id, after: { tp1: r.tp1, tp2: r.tp2, tp3: r.tp3, sl: r.sl }, ip, ua, app: 'analyst' });
      return ok(res, { id: r.id, tp1: r.tp1, tp2: r.tp2, tp3: r.tp3, sl: r.sl });
    }
    if (action === 'hit-sl') {
      // بعد التأمين (be_secured) ضرب SL يعني مخرجاً آمناً be_hit — لا خسارة
      if (['sl', 'closed', 'be_hit'].includes(r.status)) return fail(res, 409, 'rec_closed');
      const slKind = r.status === 'be_secured' ? 'be_hit' : 'sl';
      recService.applyUpdate(store, notify, ws, r, slKind, { label: slKind === 'be_hit' ? 'تحقق Break Even (مخرج آمن)' : 'وقف الخسارة', detail: `SL ${r.sl}` });
      audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.hit_sl', targetType: 'recommendation', targetId: r.id, ip, ua, app: 'analyst' });
      return ok(res, { id: r.id, status: r.status, timeline: r.timeline });
    }
    if (action === 'close') {
      recService.applyUpdate(store, notify, ws, r, 'closed', { label: 'إغلاق يدوي', detail: body.detail || null, resultPips: isFinite(Number(body.result_pips)) ? Number(body.result_pips) : null });
      audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.close', targetType: 'recommendation', targetId: r.id, ip, ua, app: 'analyst' });
      return ok(res, { id: r.id, status: 'closed', result_pips: r.resultPips });
    }
    if (action === 'boost') {
      // تعزيز عدادات الأداء (ميزة التطبيق A10) — بلا أي أثر مالي أو صلاحيات
      r.likes = Math.max(r.likes, parseInt(body.likes ?? 0, 10) || r.likes);
      r.registrations = Math.max(r.registrations, parseInt(body.registrations ?? 0, 10) || r.registrations);
      store.save();
      audit({ actorType: 'account', actorId: c.account.id, actorName: c.account.username, action: 'analyst.boost', targetType: 'recommendation', targetId: r.id, after: { likes: r.likes, registrations: r.registrations }, ip, ua, app: 'analyst' });
      return ok(res, { likes: r.likes, registrations: r.registrations });
    }
    return fail(res, 400, 'unknown_action');
  }

  // VIP conversations (A04/A05)
  if (p === '/analyst/vip/conversations' && req.method === 'GET') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const items = store.data.vipConversations.filter(cnv => !c.account.audiencePreference || cnv.analystId === c.account.id || c.account.role === 'owner').map(cnv => {
      const u = store.data.users.find(x => x.id === cnv.userId);
      const msgs = store.data.vipMessages[cnv.id] || [];
      return { id: cnv.id, user_name: u?.name || cnv.userId, user_id: cnv.userId, last_message: msgs.slice(-1)[0]?.body || null, unread: msgs.filter(m => m.authorRole === 'trader' && !m.readByAnalyst).length, created_at: cnv.createdAt };
    });
    return ok(res, { items });
  }
  const vipMsg = p.match(/^\/analyst\/vip\/conversations\/([^/]+)\/messages$/);
  if (vipMsg && req.method === 'GET') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const msgs = (store.data.vipMessages[vipMsg[1]] || []).slice(-100);
    for (const m of msgs) if (m.authorRole === 'trader') m.readByAnalyst = true;
    store.save();
    return ok(res, { messages: msgs.map(m => {
      const base = { id: m.id, text: m.body, me: m.authorRole === 'analyst', sender: m.authorRole, created_at: m.createdAt };
      if (m.authorRole === 'trader') {
        // النص الأصلي كما كتبه المستخدم لا يُستبدل أبداً + ترجمة عربية مساعدة إن اكتملت
        const ar1 = loc.resolve(m.id, 'ar');
        if (ar1.translationStatus === 'completed' && ar1.text) base.translation_ar = ar1.text;
        else base.translation_ar_status = ar1.translationStatus;
      }
      return base;
    }) });
  }
  if (vipMsg && req.method === 'POST') {
    const c = requireRole(req, res, ['analyst', 'owner'], store);
    if (!c) return null;
    const conv = store.data.vipConversations.find(x => x.id === vipMsg[1]);
    if (!conv) return fail(res, 404, 'conversation_not_found');
    const text = String(body.text || body.message || '').slice(0, 2000);
    if (!text) return fail(res, 400, 'message_required');
    const m = { id: `vm-${Date.now()}`, conversationId: conv.id, authorId: c.account.id, authorRole: 'analyst', authorName: c.account.displayName || c.account.username, body: text, createdAt: nowIso(), imageUrl: body.image_url || null };
    (store.data.vipMessages[conv.id] = store.data.vipMessages[conv.id] || []).push(m);
    store.save();
    try { loc.ensureTranslations({ contentId: m.id, type: 'vip_message', sourceText: text, correlationId: conv.id }); } catch { }
    notify.emit('analyst_message', { accountId: conv.userId }, {
      titleAr: `رسالة من المحلل ${m.authorName}`, bodyAr: text.slice(0, 120),
      payload: { conversationId: conv.id }, deepLink: 'ayzr://vip-chat',
      templateArgs: { analyst: m.authorName }, previewContentId: m.id,
      idempotencyKey: `vip_msg:${m.id}`, correlationId: conv.id,
    });
    // الرسالة الفورية عبر WS + إعادة إرسال بلغة المستخدم عند جهوزية الترجمة
    const buildVipPayload = (lang) => {
      const r1 = lang === 'ar' ? { text, translationStatus: 'source' } : loc.resolve(m.id, lang);
      return { kind: 'vip', text: (lang === 'ar' || r1.translationStatus !== 'completed') ? text : r1.text, text_original: text, translation_status: lang === 'ar' ? 'source' : r1.translationStatus, analyst: m.authorName, created_at: m.createdAt };
    };
    ws.sendToUserLocalized(conv.userId, 'chat:vip:message', buildVipPayload, { room: 'traders' });
    try { loc.whenCompleted(m.id, () => ws.sendToUserLocalized(conv.userId, 'chat:vip:message', buildVipPayload, { room: 'traders' })); } catch { }
    ws.broadcast('chat:vip:message', { conversation_id: conv.id, message: { id: m.id, text, sender: 'analyst', created_at: m.createdAt } }, { room: `user:${conv.userId}` });
    return ok(res, { message: { id: m.id, text, me: true, created_at: m.createdAt } });
  }

  return null;
};

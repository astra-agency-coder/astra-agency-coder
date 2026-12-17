'use strict';
/**
 * خدمة التوصيات المركزية — المصدر الوحيد لدورة حياة التوصية (Backend = مصدر الحقيقة):
 * publish → hit-target(1|2|3) → secure → targets(تعديل) → hit-sl → close + boost
 * كل تحديث: سلم أحداث + حدث إشعار Outbox للجمهور المستهدف + بث WS حي + تحديث التطبيقين دون إعادة تحميل.
 * الحالات المتوافقة مع تطبيق المستخدم: active|tp1|tp2|tp3|sl|closed|be_secured|be_hit
 */
'use strict';

const crypto = require('crypto');
const { nowIso } = require('../../gateway/common');

const SHORT_STATUSES = { active: 'active', tp1: 'tp1', tp2: 'tp2', tp3: 'tp3', sl: 'sl', closed: 'closed', be_secured: 'be_secured', be_hit: 'be_hit' };

function makeWatermark() { return crypto.randomBytes(2).toString('hex').toUpperCase(); }

/** نشر توصية جديدة (من تطبيق المحلل أو الإدارة). payload: {symbol,direction,entry,tp1,tp2,tp3,sl,audiences[],note} */
function publish(store, notify, ws, analystAccount, payload, { ip, ua } = {}) {
  const audiences = Array.isArray(payload.audiences) && payload.audiences.length ? payload.audiences : ['all'];
  const rec = {
    id: store.nextId('rec', 4),
    symbol: String(payload.symbol || 'XAU/USD').slice(0, 20),
    direction: String(payload.direction || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY',
    status: 'active',
    createdAt: nowIso(), updatedAt: nowIso(),
    watermark: makeWatermark(),
    entry: Number(payload.entry) || null, tp1: Number(payload.tp1) || null, tp2: Number(payload.tp2) || null,
    tp3: Number(payload.tp3) || null, sl: Number(payload.sl) || null, securedAt: null, resultPips: null,
    audience: audiences.includes('vip') ? 'vip' : audiences.includes('pro') ? 'pro' : 'all',
    audiencesRaw: audiences,
    analystId: analystAccount.id, analystName: analystAccount.displayName || analystAccount.username,
    note: String(payload.note || '').slice(0, 2000) || null,
    likes: 0, registrations: 0, likedBy: [], registeredBy: [],
    timeline: [{ kind: 'created', time: nowIso(), label: 'نشر التوصية', detail: `دخول ${payload.entry}` }],
    publishedByRole: analystAccount.role,
  };
  store.data.recommendations.unshift(rec);
  store.save();

  // التوطين: ملاحظة المحلل (نص حر) تُترجم خلفياً — النشر لا ينتظرها (المواصفة قسم 2)
  try { require('../localization/service').ensureTranslations({ contentId: rec.id, type: 'recommendation_note', sourceText: rec.note || '', correlationId: rec.id }); } catch { }

  const targets = audienceAccountIds(store, rec.audience);
  notify.emit('recommendation_new', { accountIds: targets }, {
    titleAr: `توصية ${rec.direction === 'BUY' ? 'شراء' : 'بيع'} جديدة — ${rec.symbol}`,
    bodyAr: `دخول ${rec.entry} • TP1 ${rec.tp1} • SL ${rec.sl}`,
    payload: { recId: rec.id }, deepLink: `ayzr://recommendation/${rec.id}`,
    templateArgs: { symbol: rec.symbol, direction: rec.direction, entry: rec.entry, tp1: rec.tp1, sl: rec.sl },
    idempotencyKey: `rec_publish:${rec.id}`, correlationId: rec.id,
  });
  // بث محلي: كل اتصال يصله بلغة حسابه + خريطة i18n للاتصالات غير الموثقة (تصحيح F5)
  const { timelineLabelFor } = require('../localization/templates');
  ws.broadcastLocalized('recommendation:new', (lang) => ({
    id: rec.id, symbol: rec.symbol, direction: rec.direction, entry: rec.entry,
    label: timelineLabelFor('created', lang),
    i18n: { ar: timelineLabelFor('created', 'ar'), en: timelineLabelFor('created', 'en'), tr: timelineLabelFor('created', 'tr') },
  }), { room: 'traders' });
  return rec;
}

function audienceAccountIds(store, audience) {
  return store.data.users.filter(u => u.state === 'active').filter(u =>
    audience === 'all' || audience === 'pro' ? true : audience === 'vip' ? u.tier === 'vip' : true
  ).map(u => u.id);
}

/** تحديث حالة مع إشعار موحد. kind: tp1|tp2|tp3|secure|sl|close|be_hit */
function applyUpdate(store, notify, ws, rec, kind, extra = {}) {
  // الحدث يحمل تسميته العربية الأصلية (من خدمة التوصيات) — التوطين يبني label_localized عندها (تصحيح F6)
  const ev = { kind, time: nowIso(), label: extra.label || LABEL[kind] || null, detail: extra.detail || null };
  rec.timeline = rec.timeline || [];
  rec.timeline.push(ev);
  rec.updatedAt = nowIso();
  const TYPE_BY_KIND = { tp1: 'recommendation_tp', tp2: 'recommendation_tp', tp3: 'recommendation_tp', secure: 'recommendation_secure', be_secured: 'recommendation_secure', sl: 'recommendation_sl', close: 'recommendation_update', be_hit: 'recommendation_update' };
  const LABEL = { tp1: 'تحقق الهدف الأول TP1', tp2: 'تحقق الهدف الثاني TP2', tp3: 'تحقق الهدف الثالث TP3', secure: 'تم تأمين الصفقة (Move SL to BE)', sl: 'ضرب وقف الخسارة SL', close: 'إغلاق التوصية', be_hit: 'تحقق Break Even' };
  rec.status = SHORT_STATUSES[kind] || rec.status;
  if (kind === 'secure') rec.securedAt = Number(extra.price) || rec.entry;
  if (kind === 'tp3') rec.status = 'tp3';
  if (extra.resultPips !== undefined) rec.resultPips = extra.resultPips;
  store.save();

  // بث حي محلي: التسمية ثلاثية اللغة والأرقام كما هي (تصحيح F5/F6)
  try {
    const ws1 = ws;
    const { timelineLabelFor: tlf } = require('../localization/templates');
    ws1.broadcastLocalized('recommendation:update', (lang) => ({
      id: rec.id, kind, status: rec.status, symbol: rec.symbol, price: extra.price || null,
      label: tlf(kind, lang), detail: extra.detail || null,
      i18n: { ar: tlf(kind, 'ar'), en: tlf(kind, 'en'), tr: tlf(kind, 'tr') },
    }), { room: 'traders' });
  } catch { }
  // نص حر من المحلل (تفاصيل الإغلاق) → طابور الترجمة؛ الأنواع المعروفة قوالب حتمية ثلاثية اللغة
  let previewContentId = null;
  if (kind === 'closed' && extra.detail) {
    previewContentId = `rec-${rec.id}-${ev.time}`;
    try { require('../localization/service').ensureTranslations({ contentId: previewContentId, type: 'rec_update_detail', sourceText: String(extra.detail), correlationId: rec.id }); } catch { }
  }
  const targets = audienceAccountIds(store, rec.audience);
  notify.emit(TYPE_BY_KIND[kind] || 'recommendation_update', { accountIds: targets }, {
    titleAr: `${rec.symbol} — ${LABEL[kind]}`,
    bodyAr: `${rec.direction} @ ${rec.entry}${extra.price ? ` • ${extra.price}` : ''}`,
    payload: { recId: rec.id, kind }, deepLink: `ayzr://recommendation/${rec.id}`,
    templateArgs: { symbol: rec.symbol, kind: kind, n: String(kind || '').replace('tp', ''), price: extra.price || rec.entry, detail: extra.detail || null, direction: rec.direction, entry: rec.entry },
    previewContentId,
    idempotencyKey: `rec_${kind}:${rec.id}:${ev.time.slice(0, 16)}`, correlationId: rec.id,
  });
  ws.broadcast('recommendation:update', { id: rec.id, status: rec.status, kind, detail: extra.detail || null }, { room: 'traders' });
  return rec;
}

module.exports = { publish, applyUpdate, audienceAccountIds, makeWatermark };

'use strict';
/**
 * محرك الإشعارات المركزي — أولوية قصوى.
 * التدفق الإلزامي (قسم 10-11 و19 من المواصفة):
 *   حدث في عملية Backend → Transactional Outbox (outbox.jsonl فور نجاح العملية)
 *   → Worker (دوري) → تحديد المستهدفين → قالب → إنشاء إشعار في Inbox
 *   → إرسال Push عبر المحول المناسب (FCM HTTP v1 / APNs HTTP/2) → تسجيل الحالة الصادقة
 *   → إعادة محاولة بـExponential Backoff للأخطاء المؤقتة فقط + Idempotency
 * حالات التسليم الصادقة: created → queued → submitted → delivered (فقط بتأكيد موثوق) → opened (حدث فتح من التطبيق) / failed.
 * لا يُسجل Delivered من مجرد قبول المزود — قبول FCM/APNs يثبت Submitted فقط.
 * بدون إعدادات المزود: الحالة failed + failureReason=no_provider_configured (نهائي، بلا إعادة محاولة) — صادق وليس ادعاء وصول.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('../../config');
const ws = require('../../core/ws');

let store = null; let auditFn = null; let timers = null;
function bind(s, audit) { store = s; auditFn = audit; }

const PRIORITY_HIGH = new Set(['recommendation_new', 'recommendation_tp', 'recommendation_sl', 'recommendation_secure', 'analyst_message', 'subscription_activated']);

function outboxAppend(rec) {
  fs.mkdirSync(path.dirname(cfg.OUTBOX_PATH), { recursive: true });
  fs.appendFileSync(cfg.OUTBOX_PATH, JSON.stringify(rec) + '\n', 'utf8');
}

/**
 * إنشاء حدث إشعار (بعد نجاح العملية الأساسية — Transactional Outbox).
 * targeting: {accountIds:[...]} | {audience:'all'|'free'|'pro'|'vip'} | {accountId}
 * idempotencyKey: مفتاح فريد يمنع تكرار الحدث نفسه عند إعادة المحاولة.
 */
function emit(type, targeting, { titleAr, bodyAr, payload = {}, deepLink = null, idempotencyKey, correlationId, templateArgs = null, previewContentId = null } = {}) {
  const key = idempotencyKey || `${type}:${crypto.randomBytes(6).toString('hex')}`;
  if (store.data.notificationOutbox.some(e => e.idempotencyKey === key)) {
    return { deduped: true, idempotencyKey: key };
  }
  const rec = {
    id: `ne-${crypto.randomBytes(6).toString('hex')}`,
    idempotencyKey: key, type, targeting, titleAr, bodyAr, payload, deepLink, templateArgs, previewContentId,
    priority: PRIORITY_HIGH.has(type) ? 'high' : 'normal',
    state: 'created', attempts: 0, createdAt: new Date().toISOString(),
    processedAt: null, nextAttemptAt: null, correlationId: correlationId || null, error: null,
  };
  store.data.notificationOutbox.unshift(rec);
  store.data.notificationStats.queued++;
  store.save();
  outboxAppend({ at: rec.createdAt, kind: 'event_created', id: rec.id, idempotencyKey: key, type });
  return { queued: true, id: rec.id, idempotencyKey: key };
}

/** حلّ المستهدفين من targeting. */
function resolveTargets(targeting) {
  const st = store.data;
  if (targeting.accountId) return [targeting.accountId];
  if (Array.isArray(targeting.accountIds)) return targeting.accountIds;
  const aud = targeting.audience || 'all';
  return st.users.filter(u => u.state === 'active').filter(u =>
    aud === 'all' ? true : aud === 'free' ? u.tier === 'free' : aud === 'pro' ? u.tier === 'pro' : aud === 'vip' ? u.tier === 'vip' : true
  ).map(u => u.id);
}

const RETRY_DELAYS_SEC = [2, 8, 30, 120]; // Exponential-ish Backoff — 4 محاولات ثم نهائي

/** معالجة دفعة من الأحداث: حدث واحد في كل مرة — آمن للتشغيل المتكرر. */
function processOne() {
  const now = Date.now();
  const ev = store.data.notificationOutbox.find(e =>
    (e.state === 'created' || e.state === 'queued' || (e.state === 'retry_wait' && e.nextAttemptAt && new Date(e.nextAttemptAt) <= new Date(now).toISOString())));
  if (!ev) return false;
  ev.state = 'queued'; ev.processedAt = ev.processedAt || new Date().toISOString();

  try {
    const targetIds = resolveTargets(ev.targeting);
    const deliveries = store.data.notifications.filter(n => n.notifEventId === ev.id && n._delivery);
    for (const accountId of targetIds) {
      const dupKey = ev.idempotencyKey + ':' + accountId;
      // Idempotency: إعادة معالجة الحدث لا تكرر الإشعار
      if (store.data.notifications.some(n => n._dedupKey === dupKey)) continue;
      const notif = {
        id: `nt-${crypto.randomBytes(6).toString('hex')}`, userId: accountId,
        type: ev.type, titleAr: ev.titleAr, bodyAr: ev.bodyAr, payload: ev.payload, deepLink: ev.deepLink,
        templateArgs: ev.templateArgs || null, previewContentId: ev.previewContentId || null,
        priority: ev.priority, createdAt: new Date().toISOString(), readAt: null, notifEventId: ev.id,
        _dedupKey: dupKey,
        delivery: { status: 'queued', provider: null, sentAt: null, deliveredAt: null, openedAt: null, retryCount: 0, failureReason: null },
      };
      store.data.notifications.unshift(notif);
    }
    // قص الصندوق لكل مستخدم وفق سياسة الاحتفاظ (آخر 200)
    const byUser = new Map();
    for (const n of store.data.notifications) byUser.set(n.userId, (byUser.get(n.userId) || 0) + 1);
    // (القص عند القراءة لتقليل الحمل — انظر pruneInbox)

    ev.state = 'processing';
    store.save();
    dispatchPush(ev); // حسب الحالة النهائية سيحدث save داخلها
    return true;
  } catch (e) {
    ev.state = 'failed'; ev.error = e.message;
    store.save();
    return true;
  }
}

/** إرسال Push لكل أجهزة مستهدفي الحدث — تسجيل الحالة الصادقة لكل توكن. */
async function dispatchPush(ev) {
  const cfgN = cfg;
  const configured = isProviderConfigured();
  const targetIds = resolveTargets(ev.targeting);
  let submitted = 0, failedPermanent = 0;
  for (const n of store.data.notifications.filter(x => x.notifEventId === ev.id)) {
    if (n.delivery.status === 'submitted' || n.delivery.status === 'failed_final') continue;
    const devices = store.data.pushTokens.filter(t => t.accountId === n.userId && t.active);
    if (!devices.length) {
      n.delivery = { ...n.delivery, status: configured ? 'failed_final' : 'failed_final', provider: 'none', sentAt: new Date().toISOString(), failureReason: devices.length === 0 ? 'no_active_device_tokens' : null };
      failedPermanent++;
      continue;
    }
    let anySubmitted = false, permanentFail = false, reasons = [];
    const lang = (store.data.users.find(x => x.id === n.userId) || {}).language || 'ar';
    const locText = require('../localization/service').notifView(n, lang);
    n.delivery.pushTitle = locText.title; n.delivery.pushBody = locText.body; n.delivery.pushLang = lang;
    for (const dev of devices) {
      if (!configured) { permanentFail = true; reasons.push('no_provider_configured'); continue; }
      const provider = dev.platform === 'ios' ? 'apns' : 'fcm';
      const res = await sendViaProvider(provider, dev, { title: locText.title, body: locText.body, deepLink: ev.deepLink, priority: ev.priority, eventId: ev.id, notifId: n.id });
      if (res.ok) { anySubmitted = true; }
      else {
        reasons.push(`${provider}:${res.reason}`);
        if (res.permanent) { // توكن غير صالح → تعطيله (تنظيف ذاتي)
          dev.active = false; dev.lastError = res.reason; dev.updatedAt = new Date().toISOString();
          permanentFail = true;
        }
      }
    }
    n.delivery.provider = configured ? 'fcm/apns' : 'none';
    n.delivery.sentAt = new Date().toISOString();
    if (anySubmitted) { n.delivery.status = 'submitted'; submitted++; }
    else {
      const transient = reasons.some(r => !/no_provider|invalid|unregistered|not_found/.test(r));
      if (!configured || permanentFail || ev.attempts >= RETRY_DELAYS_SEC.length) {
        n.delivery.status = 'failed_final'; n.delivery.failureReason = reasons[0] || 'unknown';
      } else {
        n.delivery.status = 'retry_wait'; n.delivery.failureReason = reasons[0] || 'transient';
      }
      if (permanentFail && !configured) n.delivery.status = 'failed_final';
    }
    n.delivery.retryCount = ev.attempts;
  }
  // حالة الحدث الإجمالية
  const notifs = store.data.notifications.filter(x => x.notifEventId === ev.id);
  const allFinal = notifs.every(n => ['submitted', 'failed_final'].includes(n.delivery.status));
  const retryPending = notifs.some(n => n.delivery.status === 'retry_wait');
  if (retryPending && ev.attempts < RETRY_DELAYS_SEC.length) {
    ev.attempts += 1;
    ev.state = 'retry_wait';
    ev.nextAttemptAt = new Date(Date.now() + RETRY_DELAYS_SEC[ev.attempts - 1] * 1000).toISOString();
  } else if (allFinal || retryPending) {
    ev.state = 'done';
    ev.error = notifs.every(n => n.delivery.status === 'failed_final') ? (notifs[0]?.delivery.failureReason || null) : null;
  }
  if (ev.state === 'done') {
    store.data.notificationStats.sent += notifs.filter(n => n.delivery.status === 'submitted').length;
    store.data.notificationStats.failed += notifs.filter(n => n.delivery.status === 'failed_final').length;
  }
  store.save();
  outboxAppend({ at: new Date().toISOString(), kind: 'event_processed', id: ev.id, state: ev.state, submitted, failed: notifs.filter(n => n.delivery.status === 'failed_final').length });
}

/** علامة Opened: يصل من التطبيق عند فتح الإشعار — الحالة الوحيدة التي تثبت أن المستخدم شاهد. */
function markOpened(notifId, accountId) {
  const n = store.data.notifications.find(x => x.id === notifId && x.userId === accountId);
  if (!n) return null;
  if (!n.readAt) n.readAt = new Date().toISOString();
  // Opened = المستخدم شاهد الإشعار فعلاً (فتح من Push أو من صندوق الإشعارات داخل التطبيق)
  // حتى لو فشل Push — المشاهدة داخل التطبيق حقيقة مستقلة عن نتيجة المزود (failureReason يبقى محفوظاً)
  if (n.delivery.status !== 'opened') { n.delivery.status = 'opened'; n.delivery.openedAt = new Date().toISOString(); }
  store.save();
  return n;
}

function isProviderConfigured() {
  return !!(cfg.FCM_PROJECT_ID && cfg.FCM_SERVICE_EMAIL && cfg.FCM_PRIVATE_KEY) || !!(cfg.APNS_KEY_ID && cfg.APNS_TEAM_ID && cfg.APNS_KEY_P8);
}

/** استدعاء المحول الفعلي. يعيد {ok} أو {ok:false, reason, permanent} — صادق أبداً. */
async function sendViaProvider(provider, device, msg) {
  try {
    if (provider === 'fcm') return await require('./providers/fcm').send(device.token, msg);
    if (provider === 'apns') return await require('./providers/apns').send(device, msg);
    return { ok: false, reason: 'no_provider_configured', permanent: true };
  } catch (e) {
    return { ok: false, reason: 'provider_error:' + e.message, permanent: false };
  }
}

/** تشغيل الـWorker الدوري. */
function startWorkers(intervalMs = 350) {
  timers = setInterval(() => { try { processOne(); } catch (e) { console.error('[notif-worker]', e.message); } }, intervalMs);
  return timers;
}
function stopWorkers() { if (timers) clearInterval(timers); }

/** قص صندوق كل مستخدم وفق الاحتفاظ (آخر 200 إشعار، أو أقدم من 90 يوماً). */
function pruneInbox(keep = 200, maxAgeDays = 90) {
  const cutoff = new Date(Date.now() - maxAgeDays * 86400000).toISOString();
  const byUser = new Map();
  const kept = [];
  for (const n of store.data.notifications) { // الأحدث أولاً (unshift عند الإنشاء)
    const c = byUser.get(n.userId) || 0;
    if (c >= keep || n.createdAt < cutoff) continue;
    byUser.set(n.userId, c + 1);
    kept.push(n);
  }
  if (kept.length !== store.data.notifications.length) {
    store.data.notifications = kept;
    store.save();
  }
}

/** إشعار داخل التطبيق فوراً (بدون Push) + بث WS — يستخدمه البث الحي للرسائل والتوصيات. */
function inboxImmediate(accountId, { type, titleAr, bodyAr, payload = {}, deepLink = null, idempotencyKey }) {
  const key = idempotencyKey || `${type}:${crypto.randomBytes(5).toString('hex')}`;
  const dupKey = key + ':' + accountId;
  if (store.data.notifications.some(n => n._dedupKey === dupKey)) return null;
  const n = {
    id: `nt-${crypto.randomBytes(6).toString('hex')}`, userId: accountId, type, titleAr, bodyAr,
    payload, deepLink, priority: 'normal', createdAt: new Date().toISOString(), readAt: null, notifEventId: null, _dedupKey: dupKey,
    delivery: { status: 'in_app', provider: 'in_app', sentAt: new Date().toISOString(), deliveredAt: new Date().toISOString(), openedAt: null, retryCount: 0, failureReason: null },
  };
  store.data.notifications.unshift(n);
  store.save();
  ws.broadcast('notification:new', { id: n.id, type, titleAr }, { room: `user:${accountId}` });
  return n;
}

/** صندوق داخلي لفريق العمل (staff) — يظهر في لوحات الدعم/الإدارة. */
function inboxStaff(type, titleAr, bodyAr, payload = {}, deepLink = null) {
  for (const a of store.data.accounts.filter(x => (x.role === 'staff' || x.role === 'owner') && x.status === 'active')) {
    inboxImmediate(a.id, { type, titleAr, bodyAr, payload, deepLink, idempotencyKey: `${type}:${payload?.ticketId || payload?.txId || crypto.randomBytes(4).toString('hex')}` });
  }
}

/** صندوق داخلي لدور كامل (analyst…) — بدون Push (In-App فقط). */
function inboxRole(role, type, titleAr, bodyAr, payload = {}, deepLink = null) {
  for (const a of store.data.accounts.filter(x => x.role === role && x.status === 'active')) {
    inboxImmediate(a.id, { type, titleAr, bodyAr, payload, deepLink, idempotencyKey: `${type}:${payload?.conversationId || payload?.recId || crypto.randomBytes(4).toString('hex')}` });
  }
}

module.exports = { bind, emit, processOne, dispatchPush, startWorkers, stopWorkers, markOpened, pruneInbox, inboxImmediate, inboxStaff, inboxRole, isProviderConfigured, resolveTargets };

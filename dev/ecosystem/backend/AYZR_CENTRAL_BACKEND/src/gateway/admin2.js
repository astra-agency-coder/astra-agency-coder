'use strict';
/**
 * بوابة Command Center — الجزء الثاني: الاشتراكات/الخطط، المالية والسجل الثابت والمزودين،
 * الدعم، المحللون والتوصيات، MCP، السوق، الإشعارات، المحتوى، التطبيقات والFlags،
 * الفريق والأدوار، الأمان والتدقيق، الإعدادات، العمليات. نفس جلسة admin.js (adminSessions).
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config');
const { ok, fail, paginate, csvResponse } = require('../core/http');
const cryptoCore = require('../core/crypto');
const sessions = require('../core/sessions');
const recService = require('../modules/recommendations/service');
const { nowIso } = require('./common');
const { adminSessions, adminPerms, ccAccount } = require('./admin');

const DAY = 86400000;
const PROTECTED_SETTINGS = ['security.mfa_required_owner', 'subscriptions.tiers'];

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, ledger, body, notify, ws } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';
  const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
  if (!p.startsWith('/api/')) return null;
  const sidRaw = ctx.sid || null;
  const sess = sidRaw ? adminSessions.get(sidRaw) : null;
  const account = sess ? store.data.accounts.find(a => a.id === sess.accountId) : null;
  if (!account) return null; // admin.js عالج المصادقة مسبقاً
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

  // ================= الخطط =================
  if (p === '/api/plans' && req.method === 'GET') {
    const denied = requirePerms(['subscriptions.view']); if (denied) return denied;
    return ok(res, { plans: store.data.plans.map(pl => ({ ...pl, activeSubs: store.data.subscriptions.filter(s => s.state === 'active' && s.plan === pl.id).length })) });
  }
  const planMatch = p.match(/^\/api\/plans\/([^/]+)$/);
  if (planMatch && req.method === 'PATCH') {
    const denied = requirePerms(['subscriptions.pricing']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const pl = store.data.plans.find(x => x.id === planMatch[1]);
    if (!pl) return fail(res, 404, 'plan_not_found');
    const before = { price: pl.price, durationMonths: pl.durationMonths, visible: pl.visible };
    if (body.price !== undefined) { if (pl.id === 'free' && Number(body.price) !== 0) return fail(res, 400, 'free_plan_must_stay_free'); if (!isFinite(Number(body.price)) || Number(body.price) < 0) return fail(res, 400, 'price_invalid'); pl.price = Number(body.price); }
    if (body.durationMonths !== undefined) { if (pl.id === 'free') return fail(res, 400, 'free_plan_duration_immutable'); pl.durationMonths = parseInt(body.durationMonths, 10) || pl.durationMonths; pl.durationDays = pl.durationMonths * 30; }
    if (body.visible !== undefined) pl.visible = !!body.visible;
    if (body.descriptionAr !== undefined) pl.descriptionAr = String(body.descriptionAr).slice(0, 500);
    if (Array.isArray(body.featuresAr)) pl.featuresAr = body.featuresAr.map(x => String(x).slice(0, 200));
    pl.updatedAt = nowIso(); pl.updatedBy = account.displayName;
    pl.history = pl.history || []; pl.history.push({ at: pl.updatedAt, by: account.displayName, reason: body.reason, before, after: { price: pl.price, visible: pl.visible } });
    store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'plans.update', targetType: 'plan', targetId: pl.id, targetName: pl.nameAr, reason: body.reason, before, after: { price: pl.price, visible: pl.visible }, ip, ua, app: 'admin' });
    return ok(res, { plan: pl });
  }

  // ================= الاشتراكات =================
  if (p === '/api/subscriptions' && req.method === 'GET') {
    const denied = requirePerms(['subscriptions.view']); if (denied) return denied;
    let list = store.data.subscriptions.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(s => ({ ...s, userName: store.data.users.find(u => u.id === s.userId)?.name || s.userId, userPublicId: store.data.users.find(u => u.id === s.userId)?.publicId, userEmail: store.data.users.find(u => u.id === s.userId)?.email }));
    const plan = q.get('plan'); if (plan && plan !== 'all') list = list.filter(s => s.plan === plan);
    const state = q.get('state'); if (state && state !== 'all') list = list.filter(s => s.state === state);
    const page = paginate(list, q, 15);
    return ok(res, { items: page.items, page: page.page, total: page.total, totalPages: page.totalPages });
  }
  if (p === '/api/subscriptions/renewals' && req.method === 'GET') {
    const denied = requirePerms(['subscriptions.view']); if (denied) return denied;
    const days = Math.min(90, parseInt(q.get('days') || '14', 10));
    const items = store.data.subscriptions.filter(s => s.state === 'active' && s.expiry && new Date(s.expiry) - Date.now() < days * DAY).sort((a, b) => a.expiry.localeCompare(b.expiry));
    return ok(res, { items, days });
  }
  if (p === '/api/subscriptions/activate' && req.method === 'POST') {
    const denied = requirePerms(['subscriptions.activate_pro', 'subscriptions.activate_vip', 'subscriptions.manual']); if (denied) return denied;
    const planId = String(body.plan || '').toLowerCase();
    if (!['pro', 'vip'].includes(planId)) return fail(res, 400, 'plan_invalid');
    if (planId === 'vip' && !hasPerm('subscriptions.activate_vip')) return fail(res, 403, 'forbidden_vip');
    const type = ['paid', 'manual', 'comp'].includes(body.activationType) ? body.activationType : 'paid';
    if (type !== 'paid') {
      const d2 = requirePerms(['subscriptions.manual']); if (d2) return d2;
      const sen = requireSensitive(); if (sen) return sen;
    }
    if (!body.reason || String(body.reason).trim().length < 10) return fail(res, 400, 'reason_required');
    const u = store.data.users.find(x => x.id === body.userId);
    if (!u) return fail(res, 404, 'user_not_found');
    let tx = null;
    if (type === 'paid') {
      tx = store.data.transactions.find(t => t.id === String(body.paymentTxId || '').trim());
      if (!tx) return fail(res, 404, 'transaction_not_found');
      if (tx.status !== 'completed' || tx.verification !== 'verified') return fail(res, 409, 'payment_not_confirmed', { transactionId: tx.id, status: tx.status, verification: tx.verification });
    }
    const months = Math.max(1, parseInt(body.months || '1', 10));
    const rec = { id: store.nextId('sub', 3), userId: u.id, plan: planId, state: 'active', start: nowIso(), expiry: new Date(Date.now() + months * 30 * DAY).toISOString(), activationType: type, activatedBy: account.displayName, paymentTxId: tx?.id || null, autoRenew: body.autoRenew !== false, createdAt: nowIso(), reason: body.reason };
    store.data.subscriptions.unshift(rec);
    const beforeTier = u.tier;
    u.tier = planId; u.expiry = rec.expiry; u.method = type; u.activatedBy = account.displayName;
    if (tx && !tx.subscriptionId) tx.subscriptionId = rec.id;
    store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'subscriptions.activate', targetType: 'subscription', targetId: rec.id, targetName: u.name, reason: body.reason, before: { tier: beforeTier }, after: { plan: planId, expiry: rec.expiry, type }, ip, ua, app: 'admin' });
    // مزامنة فورية: التفعيل من اللوحة ينعكس في تطبيق المستخدم (إشعار + WS) دون إعادة تحميل
    notify.emit('subscription_activated', { accountId: u.id }, { titleAr: 'تم تفعيل اشتراكك', bodyAr: `اشتراك ${planId.toUpperCase()} مفعّل حتى ${rec.expiry.slice(0, 10)}`, payload: { subscriptionId: rec.id }, deepLink: 'ayzr://subscription', idempotencyKey: `sub_act:${rec.id}` });
    ws.broadcast('subscription:update', { userId: u.id, tier: planId, expiry: rec.expiry }, { room: `user:${u.id}` });
    return ok(res, { subscription: { ...rec, userName: u.name } });
  }
  const subStateMatch = p.match(/^\/api\/subscriptions\/([^/]+)\/state$/);
  if (subStateMatch && req.method === 'POST') {
    const denied = requirePerms(['subscriptions.suspend']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const s = store.data.subscriptions.find(x => x.id === subStateMatch[1]);
    if (!s) return fail(res, 404, 'subscription_not_found');
    const transitions = { suspend: 'suspended', resume: 'active', cancel_renewal: 'cancelled', fix: 'active' };
    if (!transitions[body.mode]) return fail(res, 400, 'mode_invalid', { allowed: Object.keys(transitions) });
    const before = { state: s.state, autoRenew: s.autoRenew };
    s.state = transitions[body.mode];
    if (body.mode === 'cancel_renewal') s.autoRenew = false;
    s.updatedAt = nowIso(); s.updatedBy = account.displayName;
    const u = store.data.users.find(x => x.id === s.userId);
    if (u) {
      if (s.state === 'active') { u.tier = s.plan; u.expiry = s.expiry; }
      else if (!store.data.subscriptions.find(x => x.userId === u.id && x.state === 'active' && x.id !== s.id)) u.tier = 'free';
      ws.broadcast('subscription:update', { userId: u.id, tier: u.tier, state: s.state }, { room: `user:${u.id}` });
    }
    store.save();
    // مزامنة فورية: تغيير الحالة يصل للمستخدم إشعاراً (المواصفة قسم 10 — الاشتراكات)
    const NOTIF_BY_STATE = {
      suspended: ['subscription_suspended', 'تم إيقاف اشتراكك', body.reason || 'تواصل مع الدعم لمزيد من التفاصيل'],
      active: ['subscription_activated', 'تم تفعيل اشتراكك', `اشتراك ${s.plan.toUpperCase()} مفعّل حتى ${(s.expiry || '').slice(0, 10)}`],
      cancelled: ['subscription_cancelled', 'تم إلغاء اشتراكك', 'لن يتجدد الاشتراك تلقائياً'],
    };
    if (NOTIF_BY_STATE[s.state]) {
      const [ntype, ntitle, nbody] = NOTIF_BY_STATE[s.state];
      notify.emit(ntype, { accountId: s.userId }, { titleAr: ntitle, bodyAr: nbody, payload: { subscriptionId: s.id }, deepLink: 'ayzr://subscription', idempotencyKey: `sub_state:${s.id}:${s.state}:${Date.now()}` });
    }
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: `subscriptions.${body.mode}`, targetType: 'subscription', targetId: s.id, reason: body.reason, before, after: { state: s.state, autoRenew: s.autoRenew }, ip, ua, app: 'admin' });
    return ok(res, { subscription: s });
  }

  // ================= المالية =================
  if (p === '/api/finance/overview' && req.method === 'GET') {
    const denied = requirePerms(['financial.view']); if (denied) return denied;
    const txs = store.data.transactions;
    const perCurrency = {};
    for (const t of txs) {
      perCurrency[t.currency] = perCurrency[t.currency] || { currency: t.currency, payments: { completed: { count: 0, total: 0 }, pending: { count: 0, total: 0 }, failed: { count: 0, total: 0 } }, recharges: { completed: { count: 0, total: 0 }, pending: { count: 0, total: 0 }, failed: { count: 0, total: 0 } } };
      const bucket = perCurrency[t.currency][t.type === 'payment' ? 'payments' : 'recharges'][t.status];
      if (bucket) { bucket.count++; bucket.total = Math.round((bucket.total + t.amount) * 1e8) / 1e8; }
    }
    const byNetwork = {}; const byProvider = {};
    for (const t of txs) { byNetwork[t.network] = (byNetwork[t.network] || { network: t.network, count: 0 }); byNetwork[t.network].count++; byProvider[t.provider || 'crypto'] = (byProvider[t.provider || 'crypto'] || { provider: t.provider || 'crypto', count: 0 }); byProvider[t.provider || 'crypto'].count++; }
    const ranges = { daily: new Date(Date.now() - DAY).toISOString(), weekly: new Date(Date.now() - 7 * DAY).toISOString(), monthly: new Date(Date.now() - 30 * DAY).toISOString() };
    const rangeAgg = {};
    for (const [k, from] of Object.entries(ranges)) {
      const agg = {};
      for (const t of txs.filter(x => x.status === 'completed' && x.createdAt >= from)) { agg[t.currency] = agg[t.currency] || { currency: t.currency, count: 0, total: 0 }; agg[t.currency].count++; agg[t.currency].total = Math.round((agg[t.currency].total + t.amount) * 1e8) / 1e8; }
      rangeAgg[k] = Object.values(agg);
    }
    return ok(res, { perCurrency: Object.values(perCurrency), byNetwork: Object.values(byNetwork), byProvider: Object.values(byProvider), ranges: rangeAgg, ledgerHealth: ledger.verify(), pendingVerification: txs.filter(t => t.status === 'pending').length });
  }
  if (p === '/api/finance/transactions' && req.method === 'GET') {
    const denied = requirePerms(['financial.view']); if (denied) return denied;
    let list = store.data.transactions.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(t => ({ ...t, userName: store.data.users.find(u => u.id === t.userId)?.name, userPublicId: store.data.users.find(u => u.id === t.userId)?.publicId }));
    for (const [param, field] of [['type', 'type'], ['currency', 'currency'], ['network', 'network'], ['status', 'status']]) { const v = q.get(param); if (v && v !== 'all') list = list.filter(t => t[field] === v); }
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(t => [t.id, t.txid, t.userName].some(v => v && String(v).toLowerCase().includes(s)));
    if (q.get('format') === 'csv') {
      audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'financial.export', targetType: 'finance', reason: `تصدير CSV (${list.length})`, ip, ua, app: 'admin' });
      return csvResponse(res, `ayzr-transactions-${Date.now()}.csv`, ['ID', 'User', 'Type', 'Amount', 'Currency', 'Network', 'TXID', 'Status', 'Created', 'Confirmed', 'Subscription'], list.map(t => [t.id, t.userName, t.type, t.amount, t.currency, t.network, t.txid, t.status, t.createdAt, t.confirmedAt, t.subscriptionId]));
    }
    const page = paginate(list, q, 15);
    return ok(res, { items: page.items, page: page.page, total: page.total, totalPages: page.totalPages });
  }
  const txId = p.match(/^\/api\/finance\/transactions\/([^/]+)$/);
  if (txId && req.method === 'GET') {
    const denied = requirePerms(['financial.view']); if (denied) return denied;
    const t = store.data.transactions.find(x => x.id === txId[1]);
    if (!t) return fail(res, 404, 'transaction_not_found');
    return ok(res, { transaction: { ...t, userName: store.data.users.find(u => u.id === t.userId)?.name }, ledgerEntries: ledger.read({}).items.filter(e => e.refTransactionId === t.id) });
  }
  if (txId && req.method === 'POST') {
    const denied = requirePerms(['financial.verify']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const t = store.data.transactions.find(x => x.id === txId[1]);
    if (!t) return fail(res, 404, 'transaction_not_found');
    if (t.status !== 'pending') return fail(res, 409, 'transaction_not_pending');
    const decision = String(body.decision || '');
    if (!['confirm', 'reject'].includes(decision)) return fail(res, 400, 'decision_invalid');
    const before = t.status;
    if (decision === 'confirm') {
      t.status = 'completed'; t.verification = 'verified'; t.confirmedAt = nowIso();
      t.timeline.push({ text: 'completed', at: t.confirmedAt, by: account.displayName });
      const entry = ledger.append({ type: t.type === 'payment' ? 'payment_confirmed' : 'recharge_confirmed', direction: 'in', currency: t.currency, amount: t.amount, refTransactionId: t.id, subscriptionId: t.subscriptionId || null, actorName: account.displayName, reason: `تأكيد يدوي: ${body.reason}` });
      store.save();
      audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'financial.verify', targetType: 'transaction', targetId: t.id, reason: body.reason, before, after: { status: t.status, ledgerSeq: entry.seq }, ip, ua, app: 'admin' });
      return ok(res, { transaction: t, ledgerEntry: entry });
    }
    t.status = 'failed'; t.timeline.push({ text: 'rejected', at: nowIso(), by: account.displayName, reason: body.reason });
    store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'financial.verify', targetType: 'transaction', targetId: t.id, reason: body.reason, before, after: { status: 'failed' }, ip, ua, app: 'admin' });
    return ok(res, { transaction: t });
  }
  if (p === '/api/finance/ledger/adjustment' && req.method === 'POST') {
    const denied = requirePerms(['financial.verify']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const amount = Number(body.amount);
    if (!isFinite(amount) || amount === 0) return fail(res, 400, 'amount_invalid');
    if (!['in', 'out'].includes(body.direction)) return fail(res, 400, 'direction_invalid');
    const entry = ledger.append({ type: 'adjustment', direction: body.direction, currency: String(body.currency || '').toUpperCase(), amount: Math.abs(amount), refTransactionId: body.refTransactionId || null, actorName: account.displayName, reason: body.reason });
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'financial.adjustment', targetType: 'ledger_entry', targetId: String(entry.seq), reason: body.reason, after: entry, ip, ua, app: 'admin' });
    return ok(res, { ledgerEntry: entry, chain: ledger.verify() });
  }
  if (p === '/api/finance/ledger' && req.method === 'GET') {
    const denied = requirePerms(['ledger.view']); if (denied) return denied;
    const r = ledger.read({ currency: q.get('currency') || undefined, limit: Math.min(200, parseInt(q.get('pageSize') || '50', 10)), offset: (Math.max(1, parseInt(q.get('page') || '1', 10)) - 1) * 50 });
    return ok(res, { items: r.items, total: r.total, summary: ledger.summary() });
  }
  if (p === '/api/finance/ledger/verify' && req.method === 'GET') {
    const denied = requirePerms(['ledger.view']); if (denied) return denied;
    return ok(res, { chain: ledger.verify(), summary: ledger.summary(), rule: 'السجل Append-Only — التصحيح بقيد منفصل فقط' });
  }
  if (p === '/api/finance/reports' && req.method === 'GET') {
    const denied = requirePerms(['reports.view']); if (denied) return denied;
    const range = ['daily', 'weekly', 'monthly'].includes(q.get('range')) ? q.get('range') : 'weekly';
    const from = new Date(Date.now() - { daily: DAY, weekly: 7 * DAY, monthly: 30 * DAY }[range]).toISOString();
    const txs = store.data.transactions.filter(t => t.createdAt >= from);
    const perCurrency = {};
    for (const t of txs) {
      perCurrency[t.currency] = perCurrency[t.currency] || { currency: t.currency, paymentsCount: 0, paymentsTotal: 0, rechargesCount: 0, rechargesTotal: 0, pendingCount: 0, failedCount: 0 };
      if (t.status === 'completed') {
        if (t.type === 'payment') { perCurrency[t.currency].paymentsCount++; perCurrency[t.currency].paymentsTotal = Math.round((perCurrency[t.currency].paymentsTotal + t.amount) * 1e8) / 1e8; }
        else { perCurrency[t.currency].rechargesCount++; perCurrency[t.currency].rechargesTotal = Math.round((perCurrency[t.currency].rechargesTotal + t.amount) * 1e8) / 1e8; }
      } else if (t.status === 'pending') perCurrency[t.currency].pendingCount++; else if (t.status === 'failed') perCurrency[t.currency].failedCount++;
    }
    return ok(res, { range, from, to: nowIso(), perCurrency: Object.values(perCurrency), activationCount: store.data.subscriptions.filter(s => s.createdAt >= from).length });
  }
  if (p === '/api/finance/providers' && req.method === 'GET') {
    const denied = requirePerms(['financial.providers', 'financial.view']); if (denied) return denied;
    return ok(res, {
      providers: store.data.providers.map(x => ({ id: x.id, kind: x.kind, nameAr: x.nameAr, enabled: x.enabled, configured: x.configured, currencies: x.currencies, networks: x.networks, defaultProvider: !!x.defaultProvider, updatedAt: x.updatedAt, updatedBy: x.updatedBy, connectionTest: x.connectionTest, configComplete: x.configured, secretsStoredRemotely: true })),
      architecture: { launchDecision: 'العملات الرقمية فقط عند الإطلاق', modular: true, futureReady: ['card', 'wallet', 'local_methods'], secretPolicy: 'مفاتيح المزودين في Secret Manager/متغيرات البيئة — لا تُخزن هنا ولا تُرسل للمتصفح' },
    });
  }
  const provMatch = p.match(/^\/api\/finance\/providers\/([^/]+)(\/test)?$/);
  if (provMatch && req.method === 'PATCH') {
    const denied = requirePerms(['financial.providers']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const prov = store.data.providers.find(x => x.id === provMatch[1]);
    if (!prov) return fail(res, 404, 'provider_not_found');
    const before = { enabled: prov.enabled, defaultProvider: !!prov.defaultProvider };
    if (body.enabled !== undefined) { if (body.enabled && !prov.configured) return fail(res, 409, 'provider_not_configured'); prov.enabled = !!body.enabled; }
    if (body.defaultProvider !== undefined) { if (body.defaultProvider) { if (!prov.enabled) return fail(res, 409, 'provider_not_enabled'); store.data.providers.forEach(x => (x.defaultProvider = x.id === prov.id)); } else prov.defaultProvider = false; }
    prov.updatedAt = nowIso(); prov.updatedBy = account.displayName;
    store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'providers.update', targetType: 'provider', targetId: prov.id, targetName: prov.nameAr, reason: body.reason, before, after: { enabled: prov.enabled, defaultProvider: prov.defaultProvider }, ip, ua, app: 'admin' });
    return ok(res, { provider: prov });
  }
  if (provMatch && provMatch[2] === '/test' && req.method === 'POST') {
    const denied = requirePerms(['financial.providers']); if (denied) return denied;
    const prov = store.data.providers.find(x => x.id === provMatch[1]);
    if (!prov) return fail(res, 404, 'provider_not_found');
    const result = { at: nowIso(), mode: 'reference-setup-check', ok: prov.configured, detail: prov.configured ? 'الإعداد مكتمل — اختبار الشبكة الفعلي يتطلب مفاتيح المزود في بيئة الإنتاج (Secret Manager)' : 'الإعداد غير مكتمل — لا يمكن الاختبار' };
    prov.connectionTest = result; store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'providers.test_connection', targetType: 'provider', targetId: prov.id, reason: body.reason || 'فحص دوري', ip, ua, app: 'admin' });
    return ok(res, { test: result });
  }

  // ================= الدعم =================
  if (p === '/api/support/dashboard' && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    const tickets = store.data.tickets;
    return ok(res, { open: tickets.filter(t => ['new', 'open'].includes(t.status)).length, new: tickets.filter(t => t.status === 'new').length, waitingStaff: tickets.filter(t => t.status === 'waiting_staff').length, waitingUser: tickets.filter(t => t.status === 'waiting_user').length, closed: tickets.filter(t => t.status === 'closed').length, highPriority: tickets.filter(t => t.priority === 'high' && t.status !== 'closed').length, slaBreached: tickets.filter(t => ['new', 'open'].includes(t.status) && Date.now() - new Date(t.createdAt) > 8 * 3600000).length, avgFirstResponseMin: null, dataSource: 'central_backend' });
  }
  if (p === '/api/support/tickets' && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    let list = store.data.tickets.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const st = q.get('status'); if (st && st !== 'all') list = list.filter(t => t.status === st);
    const page = paginate(list, q, 15);
    return ok(res, { items: page.items.map(t => { const u = store.data.users.find(x => x.id === t.userId); const msgs = (store.data.ticketMessages[t.id] || []).filter(m => m.author !== 'note'); return { ...t, userName: u?.name, userPublicId: u?.publicId, lastMessage: msgs.slice(-1)[0]?.body, messagesCount: msgs.length, notesCount: (store.data.ticketMessages[t.id] || []).filter(m => m.author === 'note').length }; }), page: page.page, total: page.total, totalPages: page.totalPages });
  }
  const ccTk = p.match(/^\/api\/support\/tickets\/([^/]+)(\/(messages|notes|assign|status))?$/);
  if (ccTk && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    const t = store.data.tickets.find(x => x.id === ccTk[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const u = store.data.users.find(x => x.id === t.userId);
    return ok(res, { ticket: { ...t, userName: u?.name, userPublicId: u?.publicId }, messages: (store.data.ticketMessages[t.id] || []).map(m => ({ ...m, internal: m.author === 'note' })) });
  }
  if (ccTk && req.method === 'POST') {
    const t = store.data.tickets.find(x => x.id === ccTk[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const permByAction = { messages: 'tickets.reply', notes: 'tickets.internal_notes', assign: 'tickets.assign', status: 'tickets.change_status' };
    const denied = requirePerms([permByAction[ccTk[3]] || 'tickets.view']); if (denied) return denied;
    const action = ccTk[3];
    if (action === 'messages') {
      if (!body.body) return fail(res, 400, 'body_required');
      const m = { id: `m-${Date.now()}`, author: 'staff', body: String(body.body).slice(0, 4000), createdAt: nowIso(), authorName: account.displayName };
      (store.data.ticketMessages[t.id] = store.data.ticketMessages[t.id] || []).push(m);
      t.updatedAt = nowIso(); if (t.status !== 'closed') t.status = 'waiting_user';
      store.save();
      notify.emit('support_reply', { accountId: t.userId }, { titleAr: 'رد جديد من الدعم', bodyAr: m.body.slice(0, 120), payload: { ticketId: t.id }, deepLink: `ayzr://ticket/${t.id}`, idempotencyKey: `ticket_reply:${t.id}:${m.id}` });
      ws.broadcast('chat:ticket:message', { ticket_id: t.id, message: { id: m.id, text: m.body, created_at: m.createdAt } }, { room: `user:${t.userId}` });
      audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'tickets.reply', targetType: 'ticket', targetId: t.id, ip, ua, app: 'admin' });
      return ok(res, { message: m });
    }
    if (action === 'notes') {
      if (!body.body) return fail(res, 400, 'body_required');
      const m = { id: `n-${Date.now()}`, author: 'note', body: String(body.body).slice(0, 4000), createdAt: nowIso(), authorName: account.displayName };
      (store.data.ticketMessages[t.id] = store.data.ticketMessages[t.id] || []).push(m);
      t.updatedAt = nowIso(); store.save();
      return ok(res, { message: m, note: 'ملاحظة داخلية — لا تظهر للمستخدم أبداً' });
    }
    if (action === 'assign') {
      const target = body.assigneeId === 'unassigned' ? null : (store.data.accounts.find(a => a.id === (body.assigneeId || account.id)) || { id: account.id, displayName: account.displayName });
      const before = t.assigneeName;
      t.assigneeId = target?.id || null; t.assigneeName = target?.displayName || null; t.updatedAt = nowIso();
      store.save();
      audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'tickets.assign', targetType: 'ticket', targetId: t.id, before: { assignee: before }, after: { assignee: t.assigneeName }, ip, ua, app: 'admin' });
      return ok(res, { ticket: t });
    }
    if (action === 'status') {
      const allowed = ['new', 'open', 'waiting_staff', 'waiting_user', 'closed'];
      if (!allowed.includes(body.status)) return fail(res, 400, 'status_invalid', { allowed });
      const before = t.status; t.status = body.status; t.updatedAt = nowIso(); store.save();
      audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'tickets.change_status', targetType: 'ticket', targetId: t.id, before, after: t.status, ip, ua, app: 'admin' });
      return ok(res, { ticket: t });
    }
    return fail(res, 400, 'unknown_action');
  }
  if (p === '/api/support/templates' && req.method === 'GET') {
    const denied = requirePerms(['tickets.view']); if (denied) return denied;
    return ok(res, { items: store.data.templates });
  }
  if (p === '/api/support/templates' && req.method === 'POST') {
    const denied = requirePerms(['notifications.templates']); if (denied) return denied;
    if (!body.title || !body.body) return fail(res, 400, 'title_and_body_required');
    const rec = { id: `t-${Date.now()}`, title: String(body.title).slice(0, 120), body: String(body.body).slice(0, 2000) };
    store.data.templates.push(rec); store.save();
    audit({ actorType: 'admin', actorId: account.id, actorName: account.username, action: 'templates.create', targetType: 'template', targetId: rec.id, reason: body.reason || 'إضافة قالب', ip, ua, app: 'admin' });
    return ok(res, { template: rec });
  }
  if (p === '/api/support/performance' && req.method === 'GET') {
    const denied = requirePerms(['reports.view', 'tickets.view']); if (denied) return denied;
    const agents = store.data.accounts.filter(a => ['staff', 'owner'].includes(a.role));
    const rows = agents.map(s => {
      const mine = store.data.tickets.filter(t => t.assigneeId === s.id);
      return { id: s.id, name: s.displayName, status: s.status, assigned: mine.length, closed: mine.filter(t => t.status === 'closed').length, open: mine.filter(t => t.status !== 'closed').length, notes: mine.reduce((a, t) => a + (store.data.ticketMessages[t.id] || []).filter(m => m.author === 'note' && m.authorName === s.displayName).length, 0), avgFirstResponseMin: null };
    });
    return ok(res, { items: rows });
  }

  return null;
};

'use strict';
/**
 * مركز القيادة المالية: الخطط والاشتراكات، مستكشف المعاملات، التحقق من التعبئات، مزودو الدفع (معمارية Modular)،
 * التقارير، والسجل المالي غير القابل للتعديل (Append-Only + سلسلة hash).
 * قواعد صارمة:
 * • لا تُجمع المبالغ بين عملات مختلفة أبداً — كل ملخص لكل عملة على حدة.
 * • تغيير السعر لا يعدّل الاشتراكات النشطة ولا المعاملات الأصلية.
 * • التفعيل اليدوي يتطلب إعادة تحقق أمنية + سبباً؛ التفعيل المدفوع يتطلب معاملة مؤكدة وموثقة.
 * • أي تصحيح مالي = قيد تصحيح منفصل في الـLedger، وليس إعادة كتابة.
 */
'use strict';

const { ok, fail, paginate, csvResponse } = require('../lib/http');

const DAY = 86400000;

function subView(store, s) {
  const u = store.data.users.find(x => x.id === s.userId);
  return { ...s, userName: u?.name || s.userId, userPublicId: u?.publicId || null, userEmail: u?.email || null };
}
function txView(store, t) {
  const u = store.data.users.find(x => x.id === t.userId);
  return { ...t, userName: u?.name || t.userId, userPublicId: u?.publicId || null };
}

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, ledger, body, requirePerms, requireSensitive, account } = ctx;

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
    const before = { price: pl.price, currency: pl.currency, durationMonths: pl.durationMonths, visible: pl.visible, featuresAr: pl.featuresAr, limits: pl.limits, supportPriority: pl.supportPriority, descriptionAr: pl.descriptionAr };
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!isFinite(price) || price < 0) return fail(res, 400, 'price_invalid');
      if (pl.id === 'free' && price !== 0) return fail(res, 400, 'free_plan_must_stay_free');
      pl.price = price;
    }
    if (body.durationMonths !== undefined) { if (pl.id === 'free') return fail(res, 400, 'free_plan_duration_immutable'); const m = parseInt(body.durationMonths, 10); if (!isFinite(m) || m < 1 || m > 36) return fail(res, 400, 'duration_invalid'); pl.durationMonths = m; pl.durationDays = m * 30; }
    if (body.visible !== undefined) pl.visible = !!body.visible;
    if (body.descriptionAr !== undefined) pl.descriptionAr = String(body.descriptionAr).slice(0, 500);
    if (body.featuresAr !== undefined) { if (!Array.isArray(body.featuresAr)) return fail(res, 400, 'features_must_be_list'); pl.featuresAr = body.featuresAr.map(x => String(x).slice(0, 200)); }
    if (body.limits !== undefined) pl.limits = { ...pl.limits, ...body.limits };
    if (body.supportPriority !== undefined && ['normal', 'high', 'highest'].includes(body.supportPriority)) pl.supportPriority = body.supportPriority;
    pl.updatedAt = new Date().toISOString(); pl.updatedBy = account.name;
    pl.history = pl.history || []; pl.history.push({ at: pl.updatedAt, by: account.name, reason: body.reason, before, after: { price: pl.price, durationMonths: pl.durationMonths, visible: pl.visible } });
    store.save();
    audit({ action: 'plans.update', result: 'success', targetType: 'plan', targetId: pl.id, targetName: pl.nameAr, reason: body.reason, before, after: { price: pl.price, durationMonths: pl.durationMonths, visible: pl.visible }, actorName: account.name, actorIsOwner: !!account.isOwner, note: 'التغيير مركزي — ينعكس على التطبيقات والموقع عند اعتماد التكامل، ولا يمس الاشتراكات النشطة' });
    return ok(res, { plan: pl });
  }

  // ================= الاشتراكات =================
  if (p === '/api/subscriptions' && req.method === 'GET') {
    const denied = requirePerms(['subscriptions.view']); if (denied) return denied;
    let list = store.data.subscriptions.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(s => subView(store, s));
    const plan = q.get('plan'); if (plan && plan !== 'all') list = list.filter(s => s.plan === plan);
    const state = q.get('state'); if (state && state !== 'all') list = list.filter(s => s.state === state);
    const uid = q.get('userId'); if (uid) list = list.filter(s => s.userId === uid);
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(x => [x.id, x.userName, x.userPublicId].some(v => v && String(v).toLowerCase().includes(s)));
    return ok(res, paginate(list, q));
  }

  // تجديدات قريبة
  if (p === '/api/subscriptions/renewals' && req.method === 'GET') {
    const denied = requirePerms(['subscriptions.view']); if (denied) return denied;
    const days = Math.min(90, parseInt(q.get('days') || '14', 10));
    const nowMs = Date.now();
    const list = store.data.subscriptions
      .filter(s => s.state === 'active' && s.expiry && new Date(s.expiry) - nowMs < days * DAY && new Date(s.expiry) - nowMs > -DAY)
      .sort((a, b) => a.expiry.localeCompare(b.expiry)).map(s => subView(store, s));
    return ok(res, { items: list, days });
  }

  // تفعيل اشتراك
  if (p === '/api/subscriptions/activate' && req.method === 'POST') {
    const denied = requirePerms(['subscriptions.activate_pro', 'subscriptions.activate_vip', 'subscriptions.manual']); if (denied) return denied;
    const planId = String(body.plan || '').toLowerCase();
    if (!['pro', 'vip'].includes(planId)) return fail(res, 400, 'plan_invalid', { allowed: ['pro', 'vip'] });
    if (planId === 'pro' && !require('../lib/rbac').hasPermission(account, 'subscriptions.activate_pro', store)) return fail(res, 403, 'forbidden_pro');
    if (planId === 'vip' && !require('../lib/rbac').hasPermission(account, 'subscriptions.activate_vip', store)) return fail(res, 403, 'forbidden_vip');
    const type = ['paid', 'manual', 'comp'].includes(body.activationType) ? body.activationType : 'paid';
    if ((type === 'manual' || type === 'comp')) {
      const denied2 = requirePerms(['subscriptions.manual']); if (denied2) return denied2;
      const sen = requireSensitive(); if (sen) return sen; // التفعيل اليدوي عملية حساسة
    }
    if (!body.reason || String(body.reason).trim().length < 10) return fail(res, 400, 'reason_required', { minReasonLength: 10 });
    const u = store.data.users.find(x => x.id === body.userId);
    if (!u) return fail(res, 404, 'user_not_found');
    const plan = store.data.plans.find(x => x.id === planId);
    if (!plan) return fail(res, 404, 'plan_not_found');

    let tx = null;
    if (type === 'paid') {
      tx = store.data.transactions.find(t => t.id === String(body.paymentTxId || '').trim());
      if (!tx) return fail(res, 404, 'transaction_not_found');
      if (tx.status !== 'completed' || tx.verification !== 'verified') {
        audit({ action: 'subscriptions.activate', result: 'denied', targetType: 'user', targetId: u.id, targetName: u.name, reason: `دفع غير مؤكد (${tx.id})`, actorName: account.name, actorIsOwner: !!account.isOwner });
        return fail(res, 409, 'payment_not_confirmed', { transactionId: tx.id, status: tx.status, verification: tx.verification });
      }
    }
    const months = Math.max(1, parseInt(body.months || plan.durationMonths || '1', 10));
    const start = body.startAt ? new Date(body.startAt) : new Date();
    const expiry = new Date(start.getTime() + months * 30 * DAY);
    const rec = {
      id: store.nextId('sub', 3), userId: u.id, plan: planId, state: 'active',
      start: start.toISOString(), expiry: expiry.toISOString(), activationType: type,
      activatedBy: account.name, paymentTxId: tx ? tx.id : null, autoRenew: body.autoRenew !== false,
      createdAt: new Date().toISOString(), reason: body.reason,
    };
    store.data.subscriptions.unshift(rec);
    const beforeTier = u.tier;
    u.tier = planId; u.expiry = rec.expiry; u.method = type; u.activatedBy = account.name;
    if (tx && !tx.subscriptionId) tx.subscriptionId = rec.id;
    store.save();
    audit({ action: 'subscriptions.activate', result: 'success', targetType: 'subscription', targetId: rec.id, targetName: `${planId} — ${u.name}`, reason: body.reason, before: { tier: beforeTier }, after: { plan: planId, expiry: rec.expiry, type, tx: tx?.id }, actorName: account.name, actorIsOwner: !!account.isOwner, correlationId: body.correlationId });
    return ok(res, { subscription: subView(store, rec) });
  }

  // تغيير حالة اشتراك (تعليق/استئناف/إلغاء تجديد/تصحيح) — عملية حساسة
  const subStateMatch = p.match(/^\/api\/subscriptions\/([^/]+)\/state$/);
  if (subStateMatch && req.method === 'POST') {
    const denied = requirePerms(['subscriptions.suspend']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const s = store.data.subscriptions.find(x => x.id === subStateMatch[1]);
    if (!s) return fail(res, 404, 'subscription_not_found');
    const mode = String(body.mode || '');
    const transitions = { suspend: 'suspended', resume: 'active', cancel_renewal: 'cancelled', fix: 'active' };
    if (!transitions[mode]) return fail(res, 400, 'mode_invalid', { allowed: Object.keys(transitions) });
    const before = { state: s.state, autoRenew: s.autoRenew };
    s.state = transitions[mode];
    if (mode === 'cancel_renewal') s.autoRenew = false;
    if (mode === 'fix') s.autoRenew = before.autoRenew;
    s.updatedAt = new Date().toISOString(); s.updatedBy = account.name; s.stateChangeReason = body.reason;
    // لا تُعدَّل المعاملة المالية الأصلية — الربط يبقى كما هو
    const u = store.data.users.find(x => x.id === s.userId);
    if (u && s.state === 'active') { u.tier = s.plan; u.expiry = s.expiry; }
    if (u && ['suspended', 'cancelled'].includes(s.state)) { /* المالك يقرر مستوى المستخدم: نبقي tier كما هو إن وُجد اشتراك آخر نشط */ const other = store.data.subscriptions.find(x => x.userId === u.id && x.state === 'active' && x.id !== s.id); if (!other) u.tier = 'free'; }
    store.save();
    audit({ action: `subscriptions.${mode}`, result: 'success', targetType: 'subscription', targetId: s.id, targetName: subView(store, s).userName, reason: body.reason, before, after: { state: s.state, autoRenew: s.autoRenew }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { subscription: subView(store, s) });
  }

  // ================= المالية =================
  if (p === '/api/finance/overview' && req.method === 'GET') {
    const denied = requirePerms(['financial.view']); if (denied) return denied;
    const txs = store.data.transactions;
    const perCurrency = {};
    for (const t of txs) {
      const c = perCurrency[t.currency] = perCurrency[t.currency] || { currency: t.currency, payments: { completed: { count: 0, total: 0 }, pending: { count: 0, total: 0 }, failed: { count: 0, total: 0 } }, recharges: { completed: { count: 0, total: 0 }, pending: { count: 0, total: 0 }, failed: { count: 0, total: 0 } } };
      const bucket = c[t.type === 'payment' ? 'payments' : 'recharges'][t.status];
      if (bucket) { bucket.count++; bucket.total = Math.round((bucket.total + t.amount) * 1e8) / 1e8; }
    }
    const byNetwork = {};
    for (const t of txs) { byNetwork[t.network] = byNetwork[t.network] || { network: t.network, count: 0 }; byNetwork[t.network].count++; }
    const byProvider = {};
    for (const t of txs) { byProvider[t.provider || 'crypto'] = byProvider[t.provider || 'crypto'] || { provider: t.provider || 'crypto', count: 0 }; byProvider[t.provider || 'crypto'].count++; }
    const ranges = { daily: new Date(Date.now() - DAY).toISOString(), weekly: new Date(Date.now() - 7 * DAY).toISOString(), monthly: new Date(Date.now() - 30 * DAY).toISOString() };
    const rangeAggregates = {};
    for (const [k, from] of Object.entries(ranges)) {
      const slice = txs.filter(t => t.createdAt >= from);
      const agg = {};
      for (const t of slice.filter(x => x.status === 'completed')) {
        agg[t.currency] = agg[t.currency] || { currency: t.currency, count: 0, total: 0 };
        agg[t.currency].count++; agg[t.currency].total = Math.round((agg[t.currency].total + t.amount) * 1e8) / 1e8;
      }
      rangeAggregates[k] = Object.values(agg);
    }
    audit({ action: 'financial.view', result: 'success', targetType: 'finance', reason: 'عرض اللوحة المالية' });
    return ok(res, { perCurrency: Object.values(perCurrency), byNetwork: Object.values(byNetwork), byProvider: Object.values(byProvider), ranges: rangeAggregates, ledgerHealth: ledger.verify(), pendingVerification: txs.filter(t => t.status === 'pending').length });
  }

  if (p === '/api/finance/transactions' && req.method === 'GET') {
    const denied = requirePerms(['financial.view']); if (denied) return denied;
    let list = store.data.transactions.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(t => txView(store, t));
    const type = q.get('type'); if (type && type !== 'all') list = list.filter(t => t.type === type);
    const cur = q.get('currency'); if (cur && cur !== 'all') list = list.filter(t => t.currency === cur);
    const net = q.get('network'); if (net && net !== 'all') list = list.filter(t => t.network === net);
    const st = q.get('status'); if (st && st !== 'all') list = list.filter(t => t.status === st);
    const uid = q.get('userId'); if (uid) list = list.filter(t => t.userId === uid);
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(t => [t.id, t.txid, t.userName, t.userPublicId].some(v => v && String(v).toLowerCase().includes(s)));
    if (q.get('format') === 'csv') {
      audit({ action: 'financial.export', result: 'success', targetType: 'finance', reason: `تصدير CSV (${list.length} معاملة)` });
      return csvResponse(res, `ayzr-transactions-${Date.now()}.csv`, ['ID', 'User', 'Type', 'Amount', 'Currency', 'Network', 'TXID', 'Status', 'Created', 'Confirmed', 'Subscription'], list.map(t => [t.id, t.userName, t.type, t.amount, t.currency, t.network, t.txid, t.status, t.createdAt, t.confirmedAt, t.subscriptionId]));
    }
    audit({ action: 'financial.view', result: 'success', targetType: 'transactions', reason: `قائمة المعاملات page=${q.get('page') || 1}` });
    return ok(res, paginate(list, q));
  }

  const txMatch = p.match(/^\/api\/finance\/transactions\/([^/]+)$/);
  if (txMatch && req.method === 'GET') {
    const denied = requirePerms(['financial.view']); if (denied) return denied;
    const t = store.data.transactions.find(x => x.id === txMatch[1]);
    if (!t) return fail(res, 404, 'transaction_not_found');
    audit({ action: 'financial.view', result: 'success', targetType: 'transaction', targetId: t.id, reason: 'عرض تفاصيل معاملة' });
    return ok(res, { transaction: txView(store, t), ledgerEntries: ledger.read({}).items.filter(e => e.refTransactionId === t.id) });
  }

  // التحقق من تعبئة/دفع معلق — عملية حساسة تُنشئ قيداً في الـLedger عند التأكيد
  if (txMatch && req.method === 'POST') {
    const denied = requirePerms(['financial.verify']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const t = store.data.transactions.find(x => x.id === txMatch[1]);
    if (!t) return fail(res, 404, 'transaction_not_found');
    if (t.status !== 'pending') return fail(res, 409, 'transaction_not_pending', { status: t.status });
    const decision = String(body.decision || '');
    if (!['confirm', 'reject'].includes(decision)) return fail(res, 400, 'decision_invalid', { allowed: ['confirm', 'reject'] });
    const before = t.status;
    if (decision === 'confirm') {
      t.status = 'completed'; t.verification = 'verified'; t.confirmedAt = new Date().toISOString();
      t.timeline.push({ text: 'completed', at: t.confirmedAt, by: account.name });
      const entry = ledger.append({ type: t.type === 'payment' ? 'payment_confirmed' : 'recharge_confirmed', direction: 'in', currency: t.currency, amount: t.amount, refTransactionId: t.id, subscriptionId: t.subscriptionId || null, actorId: account.id, actorName: account.name, reason: `تأكيد يدوي: ${body.reason}`, correlationId: body.correlationId });
      store.save();
      audit({ action: 'financial.verify', result: 'success', targetType: 'transaction', targetId: t.id, reason: body.reason, before, after: { status: t.status, ledgerSeq: entry.seq }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { transaction: txView(store, t), ledgerEntry: entry });
    }
    t.status = 'failed'; t.timeline.push({ text: 'rejected', at: new Date().toISOString(), by: account.name, reason: body.reason });
    store.save();
    audit({ action: 'financial.verify', result: 'success', targetType: 'transaction', targetId: t.id, reason: body.reason, before, after: { status: 'failed' }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { transaction: txView(store, t) });
  }

  // قيد تصحيح مالي منفصل (لا إعادة كتابة أبداً)
  if (p === '/api/finance/ledger/adjustment' && req.method === 'POST') {
    const denied = requirePerms(['financial.verify']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const amount = Number(body.amount);
    if (!isFinite(amount) || amount === 0) return fail(res, 400, 'amount_invalid');
    if (!['in', 'out'].includes(body.direction)) return fail(res, 400, 'direction_invalid', { allowed: ['in', 'out'] });
    const entry = ledger.append({ type: 'adjustment', direction: body.direction, currency: String(body.currency || '').toUpperCase(), amount: Math.abs(amount), refTransactionId: body.refTransactionId || null, actorId: account.id, actorName: account.name, reason: body.reason, correlationId: body.correlationId });
    audit({ action: 'financial.adjustment', result: 'success', targetType: 'ledger_entry', targetId: String(entry.seq), reason: body.reason, after: entry, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { ledgerEntry: entry, chain: ledger.verify() });
  }

  if (p === '/api/finance/ledger' && req.method === 'GET') {
    const denied = requirePerms(['ledger.view']); if (denied) return denied;
    const r = ledger.read({ currency: q.get('currency') || undefined, type: q.get('type') || undefined, limit: Math.min(200, parseInt(q.get('pageSize') || '50', 10)), offset: (Math.max(1, parseInt(q.get('page') || '1', 10)) - 1) * 50 });
    return ok(res, { items: r.items, total: r.total, summary: ledger.summary() });
  }

  if (p === '/api/finance/ledger/verify' && req.method === 'GET') {
    const denied = requirePerms(['ledger.view']); if (denied) return denied;
    return ok(res, { chain: ledger.verify(), summary: ledger.summary(), rule: 'السجل Append-Only — التصحيح بقيد منفصل فقط' });
  }

  if (p === '/api/finance/reports' && req.method === 'GET') {
    const denied = requirePerms(['reports.view']); if (denied) return denied;
    const range = ['daily', 'weekly', 'monthly'].includes(q.get('range')) ? q.get('range') : 'weekly';
    const from = { daily: Date.now() - DAY, weekly: Date.now() - 7 * DAY, monthly: Date.now() - 30 * DAY }[range];
    const txs = store.data.transactions.filter(t => t.createdAt >= new Date(from).toISOString());
    const perCurrency = {};
    for (const t of txs.filter(x => x.status === 'completed')) {
      perCurrency[t.currency] = perCurrency[t.currency] || { currency: t.currency, paymentsCount: 0, paymentsTotal: 0, rechargesCount: 0, rechargesTotal: 0, pendingCount: 0, failedCount: 0 };
      if (t.type === 'payment') { perCurrency[t.currency].paymentsCount++; perCurrency[t.currency].paymentsTotal = Math.round((perCurrency[t.currency].paymentsTotal + t.amount) * 1e8) / 1e8; }
      else { perCurrency[t.currency].rechargesCount++; perCurrency[t.currency].rechargesTotal = Math.round((perCurrency[t.currency].rechargesTotal + t.amount) * 1e8) / 1e8; }
    }
    for (const t of txs.filter(x => x.status !== 'completed')) {
      const c = perCurrency[t.currency] = perCurrency[t.currency] || { currency: t.currency, paymentsCount: 0, paymentsTotal: 0, rechargesCount: 0, rechargesTotal: 0, pendingCount: 0, failedCount: 0 };
      if (t.status === 'pending') c.pendingCount++; if (t.status === 'failed') c.failedCount++;
    }
    audit({ action: 'reports.view', result: 'success', targetType: 'finance', reason: `تقرير ${range}` });
    return ok(res, { range, from: new Date(from).toISOString(), to: new Date().toISOString(), perCurrency: Object.values(perCurrency), activationCount: store.data.subscriptions.filter(s => s.createdAt >= new Date(from).toISOString()).length });
  }

  // ================= مزودو الدفع =================
  if (p === '/api/finance/providers' && req.method === 'GET') {
    const denied = requirePerms(['financial.providers', 'financial.view']); if (denied) return denied;
    return ok(res, {
      providers: store.data.providers.map(x => ({
        id: x.id, kind: x.kind, nameAr: x.nameAr, enabled: x.enabled, configured: x.configured,
        currencies: x.currencies, networks: x.networks, defaultProvider: !!x.defaultProvider,
        updatedAt: x.updatedAt, updatedBy: x.updatedBy, connectionTest: x.connectionTest,
        // لا تُعاد أسرار الاتصال أبداً للواجهة — يظهر فقط حالة اكتمال الإعداد
        configComplete: x.configured, secretsStoredRemotely: true,
      })),
      architecture: { launchDecision: 'العملات الرقمية فقط عند الإطلاق', modular: true, futureReady: ['card', 'wallet', 'local_methods'], secretPolicy: 'مفاتيح المزودين في Secret Manager/متغيرات البيئة — لا تُخزن في قاعدة البيانات ولا تُرسل للمتصفح' },
    });
  }

  const provMatch = p.match(/^\/api\/finance\/providers\/([^/]+)(\/test)?$/);
  if (provMatch && req.method === 'PATCH') {
    const denied = requirePerms(['financial.providers']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const prov = store.data.providers.find(x => x.id === provMatch[1]);
    if (!prov) return fail(res, 404, 'provider_not_found');
    const before = { enabled: prov.enabled, defaultProvider: !!prov.defaultProvider };
    if (body.enabled !== undefined) {
      if (body.enabled && !prov.configured) return fail(res, 409, 'provider_not_configured', { rule: 'لا يُفعّل مزود غير مكتمل الإعداد' });
      prov.enabled = !!body.enabled;
      if (prov.enabled) { prov.connectionTest = { at: new Date().toISOString(), result: 'ok-reference' }; }
    }
    if (body.defaultProvider !== undefined) {
      if (body.defaultProvider) {
        if (!prov.enabled) return fail(res, 409, 'provider_not_enabled');
        store.data.providers.forEach(x => (x.defaultProvider = x.id === prov.id));
      } else prov.defaultProvider = false;
    }
    prov.updatedAt = new Date().toISOString(); prov.updatedBy = account.name;
    store.save();
    audit({ action: 'providers.update', result: 'success', targetType: 'provider', targetId: prov.id, targetName: prov.nameAr, reason: body.reason, before, after: { enabled: prov.enabled, defaultProvider: prov.defaultProvider }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { provider: prov });
  }

  if (provMatch && provMatch[2] === '/test' && req.method === 'POST') {
    const denied = requirePerms(['financial.providers']); if (denied) return denied;
    const prov = store.data.providers.find(x => x.id === provMatch[1]);
    if (!prov) return fail(res, 404, 'provider_not_found');
    // اختبار الاتصال الحقيقي يتطلب تكامل مزود فعلي؛ في البيئة المرجعية يُفحص اكتمال الإعداد فقط (بلا ادعاء اتصال)
    const result = { at: new Date().toISOString(), mode: upstreamConfiguredNote(), ok: prov.configured, detail: prov.configured ? 'الإعداد مكتمل — اختبار الشبكة الفعلي يتطلب مفاتيح المزود في بيئة الإنتاج (Secret Manager)' : 'الإعداد غير مكتمل — لا يمكن الاختبار' };
    prov.connectionTest = result; store.save();
    audit({ action: 'providers.test_connection', result: 'success', targetType: 'provider', targetId: prov.id, reason: body.reason || 'اختبار اتصال مزود الدفع', actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { test: result });
  }

  return null;
};

function upstreamConfiguredNote() { return 'reference-setup-check'; }

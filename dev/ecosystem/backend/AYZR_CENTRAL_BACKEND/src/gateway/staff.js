'use strict';
/**
 * بوابة AYZR Support — العقد الحرفي لتطبيق الدعم (مسارات staff بحسب app_config.dart):
 * /staff/auth/login → mfaTicket → /staff/auth/mfa/verify (MFA إلزامي كما في العقد القائم)
 * dashboard, activity, users, subscriptions(activate/suspend), financial(transactions/summary/verify),
 * tickets(list/detail/messages/assign/status/notes), reply-templates, notifications, audit, reports.
 * الصلاحيات على الخادم بمستويات agent/operator/manager — لا يمكن للموظف تجاوزها ولا تعديل السجلات المالية الأصلية.
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config');
const { ok, fail, paginate } = require('../core/http');
const rl = require('../core/ratelimit');
const cryptoCore = require('../core/crypto');
const sessions = require('../core/sessions');
const { nowIso } = require('./common');

const DAY = 86400000;
const MFA_TTL = 5 * 60000;
const mfaTickets = new Map();

function staffPerms(account) {
  const level = account.staffLevel || 'agent'; // agent | operator | manager
  const base = ['tickets.view', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes', 'users.read', 'subscriptions.view', 'dashboard.view'];
  const op = [...base, 'subscriptions.activate_pro', 'subscriptions.activate_vip', 'subscriptions.suspend', 'financial.view'];
  const mgr = [...op, 'audit.view', 'reports.view', 'reports.export', 'users.suspend'];
  return level === 'manager' ? mgr : level === 'operator' ? op : base;
}
function hasPerm(account, perm) { return account.role === 'owner' || staffPerms(account).includes(perm); }

function staffView(account) {
  return { id: account.id, name: account.displayName, email: account.recoveryEmail, roles: [account.staffLevel || 'agent'], permissions: staffPerms(account) };
}

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, notify, ledger, ws: wsCtx } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';

  // ---- الخطوة 1: دخول الموظف (كلمة المرور) → mfaTicket ----
  if (p === '/staff/auth/login' && req.method === 'POST') {
    if (!rl.rateLimit(`stafflogin:${ip}`, 15, 60000)) return fail(res, 429, 'rate_limited');
    const locked = rl.isLocked('stafflogin', body.email, ip);
    if (locked) return fail(res, 429, 'login_locked');
    const acc = store.data.accounts.find(a => a.recoveryEmail === String(body.email || '').toLowerCase() && ['staff', 'owner'].includes(a.role) && a.status === 'active');
    if (!acc || !cryptoCore.verifyPassword(body.password, acc.passwordSalt, acc.passwordHash)) {
      rl.recordFail('stafflogin', body.email, ip, 8, 15 * 60000);
      audit({ actorName: String(body.email || '').slice(0, 40), action: 'staff.login', targetType: 'account', result: 'denied', reason: 'بيانات غير صحيحة', ip, ua, app: 'staff' });
      return fail(res, 401, 'invalid_credentials');
    }
    const ticket = crypto.randomBytes(12).toString('hex');
    mfaTickets.set(ticket, { accountId: acc.id, at: Date.now() });
    for (const [t, v] of [...mfaTickets]) if (Date.now() - v.at > MFA_TTL) mfaTickets.delete(t);
    return ok(res, { mfaRequired: true, mfaTicket: ticket });
  }

  // ---- الخطوة 2: MFA إلزامي → جلسة موظف ----
  if (p === '/staff/auth/mfa/verify' && req.method === 'POST') {
    if (!rl.rateLimit(`staffmfa:${ip}`, 20, 60000)) return fail(res, 429, 'rate_limited');
    const rec = mfaTickets.get(String(body.mfaTicket || ''));
    if (!rec || Date.now() - rec.at > MFA_TTL) return fail(res, 401, 'invalid_mfa_ticket');
    const acc = store.data.accounts.find(a => a.id === rec.accountId && a.status === 'active');
    if (!acc?.mfaSecret || !cryptoCore.verifyTotp(acc.mfaSecret, body.code)) {
      audit({ actorName: acc?.username || '?', action: 'staff.mfa', targetType: 'account', targetId: acc?.id, result: 'denied', reason: 'رمز MFA غير صحيح', ip, ua, app: 'staff' });
      return fail(res, 401, 'invalid_mfa_code');
    }
    mfaTickets.delete(body.mfaTicket);
    rl.clearFails('stafflogin', acc.recoveryEmail, ip);
    const sub = sessions.createSession(acc, { platform: 'support-app', ua, ip });
    acc.lastLoginAt = nowIso();
    store.save();
    audit({ actorType: 'staff', actorId: acc.id, actorName: acc.username, action: 'staff.login', targetType: 'account', targetId: acc.id, ip, ua, app: 'staff' });
    return ok(res, { token: sub.accessToken, staff: staffView(acc) });
  }

  // التحقق من جلسة الموظف لبقية المسارات
  const auth = sessions.authenticate(req.headers.authorization);
  const staffAcc = auth && ['staff', 'owner'].includes(auth.account.role) ? auth.account : null;
  const denied = () => {
    audit({ actorName: auth?.account?.username || '?', action: 'staff.permission_denied', targetType: 'endpoint', targetId: p, result: 'denied', ip, ua, app: 'staff' });
    return fail(res, 403, 'forbidden');
  };

  if (p === '/staff/auth/me' && req.method === 'GET') {
    if (!staffAcc) return fail(res, 401, 'unauthorized');
    return ok(res, { staff: staffView(staffAcc), session: { id: auth.session.id } });
  }
  if (p === '/staff/auth/logout' && req.method === 'POST') {
    if (staffAcc) { sessions.revokeSession(auth.session.id); audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'staff.logout', targetType: 'session', targetId: auth.session.id, ip, ua, app: 'staff' }); }
    return ok(res, { ok: true });
  }

  if (!staffAcc) return p.startsWith('/staff/') ? fail(res, 401, 'unauthorized') : null;

  // ---- لوحة الدعم ----
  if (p === '/staff/dashboard' && req.method === 'GET') {
    const tickets = store.data.tickets;
    const txs = store.data.transactions;
    const today = nowIso().slice(0, 10);
    const month = today.slice(0, 7);
    const pendingByCurrency = {};
    for (const t of txs.filter(x => x.status === 'pending')) {
      pendingByCurrency[t.currency] = pendingByCurrency[t.currency] || { currency: t.currency, amount: 0, count: 0 };
      pendingByCurrency[t.currency].amount = Math.round((pendingByCurrency[t.currency].amount + t.amount) * 1e8) / 1e8;
      pendingByCurrency[t.currency].count++;
    }
    return ok(res, {
      today: {
        newTickets: tickets.filter(t => t.createdAt.slice(0, 10) === today).length,
        newUsers: store.data.users.filter(u => (u.registeredAt || '').slice(0, 10) === today).length,
        completedPayments: txs.filter(t => t.type === 'payment' && t.status === 'completed' && (t.confirmedAt || t.createdAt).slice(0, 10) === today).length,
        recharges: txs.filter(t => t.type === 'recharge' && t.status === 'completed' && (t.confirmedAt || t.createdAt).slice(0, 10) === today).length,
      },
      openTickets: tickets.filter(t => ['new', 'open'].includes(t.status)).length,
      myOpenTickets: tickets.filter(t => t.assigneeId === staffAcc.id && t.status !== 'closed').length,
      waitingStaff: tickets.filter(t => t.status === 'waiting_staff').length,
      urgent: tickets.filter(t => t.priority === 'high' && t.status !== 'closed').length,
      financial: {
        todayCompleted: txs.filter(t => t.status === 'completed' && (t.confirmedAt || t.createdAt).slice(0, 10) === today).reduce((a, t) => a + (t.currency === 'USDT' ? t.amount : 0), 0),
        monthCompleted: txs.filter(t => t.status === 'completed' && (t.confirmedAt || t.createdAt).slice(0, 7) === month).reduce((a, t) => a + (t.currency === 'USDT' ? t.amount : 0), 0),
        pendingByCurrency: Object.values(pendingByCurrency),
      },
    });
  }

  if (p === '/staff/activity' && req.method === 'GET') {
    const items = [...store.data.activity, ...audit.read({ limit: 12 }).items.map(a => ({ id: `aud-${a.seq}`, kind: 'audit', text: `${a.action} — ${a.actorName || 'النظام'}`, at: a.at, operatorName: a.actorName, userId: a.targetId }))]
      .sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, parseInt(q.get('limit') || '15', 10));
    return ok(res, { items });
  }

  // ---- المستخدمون ----
  if (p === '/staff/users' && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'users.read')) return denied();
    let list = store.data.users.slice();
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(u => [u.name, u.email, u.publicId, u.id].some(v => String(v || '').toLowerCase().includes(s)));
    const tier = q.get('tier'); if (tier && tier !== 'all') list = list.filter(u => u.tier === tier);
    const page = paginate(list, q, 20);
    return ok(res, { items: page.items.map(u => ({ id: u.id, name: u.name, email: u.email, publicId: u.publicId, tier: u.tier, state: u.state, registeredAt: u.registeredAt, lastActivity: u.lastActivity, openTickets: store.data.tickets.filter(t => t.userId === u.id && t.status !== 'closed').length, expiry: u.expiry, method: u.method, activatedBy: u.activatedBy })), page: page.page, total: page.total });
  }
  const userMatch = p.match(/^\/staff\/users\/([^/]+)$/);
  if (userMatch && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'users.read')) return denied();
    const u = store.data.users.find(x => x.id === userMatch[1]);
    if (!u) return fail(res, 404, 'user_not_found');
    const sub = store.data.subscriptions.filter(s => s.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
    const txs = store.data.transactions.filter(t => t.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const byCurrency = {};
    for (const t of txs.filter(x => x.status === 'completed')) {
      byCurrency[t.currency] = byCurrency[t.currency] || { currency: t.currency, rechargeTotal: 0, rechargeCount: 0 };
      if (t.type === 'recharge') { byCurrency[t.currency].rechargeTotal = Math.round((byCurrency[t.currency].rechargeTotal + t.amount) * 1e8) / 1e8; byCurrency[t.currency].rechargeCount++; }
    }
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'staff.view_user', targetType: 'user', targetId: u.id, ip, ua, app: 'staff' });
    return ok(res, {
      id: u.id, name: u.name, email: u.email, publicId: u.publicId, tier: u.tier, state: u.state,
      registeredAt: u.registeredAt, lastActivity: u.lastActivity,
      subscription: sub ? { tier: sub.plan, state: sub.state, planName: sub.plan, start: sub.start, expiry: sub.expiry, activationMethod: sub.activationType, activatedBy: sub.activatedBy, changes: [{ text: 'آخر حالة', at: sub.updatedAt || sub.createdAt, operatorName: sub.updatedBy || sub.activatedBy }] } : null,
      financial: { byCurrency: Object.values(byCurrency), rechargesCount: txs.filter(t => t.type === 'recharge').length, paymentsCount: txs.filter(t => t.type === 'payment').length, paymentsSuccess: txs.filter(t => t.type === 'payment' && t.status === 'completed').length, paymentsPending: txs.filter(t => t.status === 'pending').length, paymentsFailed: txs.filter(t => t.status === 'failed').length, lastTransaction: txs[0] || null },
      transactions: txs.slice(0, 10).map(t => ({ id: t.id, type: t.type, status: t.status, currency: t.currency, amount: t.amount, createdAt: t.createdAt, timeline: t.timeline || [] })),
    });
  }

  // ---- الاشتراكات (تفعيل/إيقاف — بدون تعديل السجلات المالية الأصلية) ----
  if (p === '/staff/subscriptions/activate' && req.method === 'POST') {
    if (!hasPerm(staffAcc, 'subscriptions.activate_pro')) return denied();
    const planId = String(body.plan || '').toLowerCase();
    if (!['pro', 'vip'].includes(planId)) return fail(res, 400, 'plan_invalid');
    if (planId === 'vip' && !hasPerm(staffAcc, 'subscriptions.activate_vip')) return denied();
    const u = store.data.users.find(x => x.id === body.userId);
    if (!u) return fail(res, 404, 'user_not_found');
    let tx = null;
    if ((body.activationType || 'paid') === 'paid') {
      tx = store.data.transactions.find(t => t.id === String(body.paymentTxId || '').trim());
      if (!tx) return fail(res, 404, 'transaction_not_found');
      if (tx.status !== 'completed' || tx.verification !== 'verified') return fail(res, 409, 'payment_not_confirmed');
    }
    const months = Math.max(1, parseInt(body.months || '1', 10));
    const rec = {
      id: store.nextId('sub', 3), userId: u.id, plan: planId, state: 'active',
      start: nowIso(), expiry: new Date(Date.now() + months * 30 * DAY).toISOString(),
      activationType: body.activationType || 'paid', activatedBy: staffAcc.displayName,
      paymentTxId: tx?.id || null, autoRenew: true, createdAt: nowIso(),
    };
    store.data.subscriptions.unshift(rec);
    u.tier = planId; u.expiry = rec.expiry; u.method = rec.activationType; u.activatedBy = staffAcc.displayName;
    if (tx && !tx.subscriptionId) tx.subscriptionId = rec.id;
    store.save();
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'subscriptions.activate', targetType: 'subscription', targetId: rec.id, targetName: u.name, after: { plan: planId, months, tx: tx?.id }, ip, ua, app: 'staff' });
    // مزامنة فورية: اشتراك مفعّل → إشعار المستخدم + بث حي (صلاحياته تتحدث دون إعادة تثبيت)
    notify.emit('subscription_activated', { accountId: u.id }, { titleAr: 'تم تفعيل اشتراكك', bodyAr: `اشتراك ${planId.toUpperCase()} مفعّل حتى ${rec.expiry.slice(0, 10)}`, payload: { subscriptionId: rec.id }, deepLink: 'ayzr://subscription', idempotencyKey: `sub_act:${rec.id}` });
    return ok(res, { subscription: { id: rec.id, tier: rec.plan, state: rec.state, expiry: rec.expiry }, user: { id: u.id, tier: u.tier } });
  }
  if (p === '/staff/subscriptions/suspend' && req.method === 'POST') {
    if (!hasPerm(staffAcc, 'subscriptions.suspend')) return denied();
    const s = store.data.subscriptions.find(x => x.id === body.subscriptionId || (x.userId === body.userId && x.state === 'active'));
    if (!s) return fail(res, 404, 'subscription_not_found');
    const before = s.state;
    s.state = 'suspended'; s.updatedAt = nowIso(); s.updatedBy = staffAcc.displayName;
    const u = store.data.users.find(x => x.id === s.userId);
    if (u && !store.data.subscriptions.find(x => x.userId === s.userId && x.state === 'active' && x.id !== s.id)) u.tier = 'free';
    store.save();
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'subscriptions.suspend', targetType: 'subscription', targetId: s.id, before: { state: before }, after: { state: s.state }, reason: body.reason || 'إيقاف من الدعم', ip, ua, app: 'staff' });
    notify.emit('subscription_suspended', { accountId: s.userId }, { titleAr: 'تم إيقاف اشتراكك', bodyAr: body.reason || 'تواصل مع الدعم لمزيد من التفاصيل', payload: { subscriptionId: s.id }, idempotencyKey: `sub_susp:${s.id}:${Date.now()}` });
    return ok(res, { subscription: { id: s.id, state: s.state } });
  }

  // ---- المالية (قراءة + تحقق التعبئة المعلقة فقط — لا تعديل سجلات أصلية) ----
  if (p === '/staff/financial/transactions' && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'financial.view')) return denied();
    let list = store.data.transactions.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const type = q.get('type'); if (type && type !== 'all') list = list.filter(t => t.type === type);
    const st = q.get('status'); if (st && st !== 'all') list = list.filter(t => t.status === st);
    const cur = q.get('currency'); if (cur && cur !== 'all') list = list.filter(t => t.currency === cur);
    const page = paginate(list, q, 20);
    return ok(res, { items: page.items.map(t => ({ id: t.id, userId: t.userId, type: t.type, status: t.status, currency: t.currency, amount: t.amount, network: t.network, createdAt: t.createdAt, confirmedAt: t.confirmedAt, timeline: t.timeline || [], verification: t.verification, txid: t.txid })), page: page.page, total: page.total });
  }
  const txMatch = p.match(/^\/staff\/financial\/transactions\/([^/]+)$/);
  if (txMatch && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'financial.view')) return denied();
    const t = store.data.transactions.find(x => x.id === txMatch[1]);
    if (!t) return fail(res, 404, 'transaction_not_found');
    const u = store.data.users.find(x => x.id === t.userId);
    return ok(res, { transaction: { ...t, userName: u?.name }, timeline: t.timeline || [] });
  }
  if (txMatch && req.method === 'POST') {
    if (!hasPerm(staffAcc, 'financial.view')) return denied();
    const t = store.data.transactions.find(x => x.id === txMatch[1]);
    if (!t) return fail(res, 404, 'transaction_not_found');
    if (t.status !== 'pending') return fail(res, 409, 'transaction_not_pending');
    const decision = String(body.decision || '');
    if (!['confirm', 'reject'].includes(decision)) return fail(res, 400, 'decision_invalid');
    const before = t.status;
    if (decision === 'confirm') {
      t.status = 'completed'; t.verification = 'verified'; t.confirmedAt = nowIso();
      t.timeline.push({ text: 'completed', at: t.confirmedAt, by: staffAcc.displayName });
      const entry = ledger.append({ type: t.type === 'payment' ? 'payment_confirmed' : 'recharge_confirmed', direction: 'in', currency: t.currency, amount: t.amount, refTransactionId: t.id, actorName: staffAcc.displayName, reason: `تأكيد موظف: ${body.reason || 'تحقق من الشبكة'}`, app: 'staff' });
      store.save();
      audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'financial.verify', targetType: 'transaction', targetId: t.id, before: { status: before }, after: { status: t.status, ledgerSeq: entry.seq }, reason: body.reason, ip, ua, app: 'staff' });
      return ok(res, { transaction: t, ledgerSeq: entry.seq });
    }
    t.status = 'failed';
    t.timeline.push({ text: 'rejected', at: nowIso(), by: staffAcc.displayName, reason: body.reason || null });
    store.save();
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'financial.verify', targetType: 'transaction', targetId: t.id, before: { status: before }, after: { status: 'failed' }, reason: body.reason, ip, ua, app: 'staff' });
    return ok(res, { transaction: t });
  }
  if (p === '/staff/financial/summary' && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'financial.view')) return denied();
    const txs = store.data.transactions;
    const byCurrency = {};
    for (const t of txs.filter(x => x.status === 'completed' && x.type === 'recharge')) {
      byCurrency[t.currency] = byCurrency[t.currency] || { currency: t.currency, rechargeTotal: 0, rechargeCount: 0 };
      byCurrency[t.currency].rechargeTotal = Math.round((byCurrency[t.currency].rechargeTotal + t.amount) * 1e8) / 1e8;
      byCurrency[t.currency].rechargeCount++;
    }
    const last = txs.filter(t => t.status === 'completed').sort((a, b) => (b.confirmedAt || b.createdAt).localeCompare(a.confirmedAt || a.createdAt))[0] || null;
    return ok(res, {
      byCurrency: Object.values(byCurrency),
      rechargesCount: txs.filter(t => t.type === 'recharge').length,
      paymentsCount: txs.filter(t => t.type === 'payment').length,
      paymentsSuccess: txs.filter(t => t.type === 'payment' && t.status === 'completed').length,
      paymentsPending: txs.filter(t => t.status === 'pending').length,
      paymentsFailed: txs.filter(t => t.status === 'failed').length,
      lastTransaction: last ? { id: last.id, type: last.type, currency: last.currency, amount: last.amount, createdAt: last.createdAt } : null,
    });
  }

  // ---- التذاكر ----
  if (p === '/staff/tickets' && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'tickets.view')) return denied();
    let list = store.data.tickets.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const st = q.get('status'); if (st && st !== 'all') list = list.filter(t => t.status === st);
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(t => [t.id, t.subject].some(v => String(v).toLowerCase().includes(s)));
    const page = paginate(list, q, 20);
    return ok(res, { items: page.items.map(t => { const u = store.data.users.find(x => x.id === t.userId); const msgs = (store.data.ticketMessages[t.id] || []).filter(m => m.author !== 'note'); return { id: t.id, subject: t.subject, status: t.status, priority: t.priority, userId: t.userId, userName: u?.name, userPublicId: u?.publicId, assigneeId: t.assigneeId, assigneeName: t.assigneeName, createdAt: t.createdAt, updatedAt: t.updatedAt, lastMessage: msgs.slice(-1)[0]?.body || null, messagesCount: msgs.length }; }), page: page.page, total: page.total });
  }
  const tkMatch = p.match(/^\/staff\/tickets\/([^/]+)(\/(messages|assign|status|notes))?$/);
  if (tkMatch && req.method === 'GET' && !tkMatch[2]) {
    if (!hasPerm(staffAcc, 'tickets.view')) return denied();
    const t = store.data.tickets.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const u = store.data.users.find(x => x.id === t.userId);
    const msgs = store.data.ticketMessages[t.id] || [];
    return ok(res, { ticket: { id: t.id, subject: t.subject, status: t.status, priority: t.priority, userId: t.userId, userName: u?.name, userPublicId: u?.publicId, userTier: u?.tier, assigneeId: t.assigneeId, assigneeName: t.assigneeName, createdAt: t.createdAt, updatedAt: t.updatedAt }, messages: msgs.map(m => ({ id: m.id, author: m.author, authorName: m.authorName, text: m.body, body: m.body, internal: m.author === 'note', createdAt: m.createdAt, image: m.imageUrl || null })) });
  }
  if (tkMatch && req.method === 'POST' && tkMatch[3] === 'messages') {
    if (!hasPerm(staffAcc, 'tickets.reply')) return denied();
    const t = store.data.tickets.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const text = String(body.message || body.text || body.body || '').slice(0, 4000);
    if (!text) return fail(res, 400, 'message_required');
    const m = { id: `m-${Date.now()}`, author: 'staff', body: text, createdAt: nowIso(), authorName: staffAcc.displayName, imageUrl: body.image_url || null };
    (store.data.ticketMessages[t.id] = store.data.ticketMessages[t.id] || []).push(m);
    t.status = t.status === 'closed' ? 'open' : 'waiting_user'; t.updatedAt = nowIso();
    store.save();
    // مزامنة فورية للمستخدم: رسالة دعم → إشعار Push + بث حي + صندوق
    notify.emit('support_reply', { accountId: t.userId }, { titleAr: 'رد جديد من الدعم', bodyAr: text.slice(0, 120), payload: { ticketId: t.id }, deepLink: `ayzr://ticket/${t.id}`, idempotencyKey: `ticket_reply:${t.id}:${m.id}` });
    wsCtx.broadcast('chat:ticket:message', { ticket_id: t.id, message: { id: m.id, text, created_at: m.createdAt } }, { room: `user:${t.userId}` });
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'tickets.reply', targetType: 'ticket', targetId: t.id, ip, ua, app: 'staff' });
    return ok(res, { message: { id: m.id, text, created_at: m.createdAt }, ticket: { id: t.id, status: t.status } });
  }
  if (tkMatch && req.method === 'POST' && tkMatch[3] === 'notes') {
    if (!hasPerm(staffAcc, 'tickets.internal_notes')) return denied();
    const t = store.data.tickets.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const text = String(body.message || body.text || body.body || '').slice(0, 4000);
    const m = { id: `n-${Date.now()}`, author: 'note', body: text, createdAt: nowIso(), authorName: staffAcc.displayName };
    (store.data.ticketMessages[t.id] = store.data.ticketMessages[t.id] || []).push(m);
    t.updatedAt = nowIso();
    store.save();
    return ok(res, { message: { id: m.id, internal: true }, note: 'ملاحظة داخلية — لا تُرسل للمستخدم' });
  }
  if (tkMatch && req.method === 'POST' && tkMatch[3] === 'assign') {
    if (!hasPerm(staffAcc, 'tickets.assign')) return denied();
    const t = store.data.tickets.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const target = body.assigneeId === 'me' || !body.assigneeId ? staffAcc : store.data.accounts.find(a => a.id === body.assigneeId);
    const before = t.assigneeName;
    t.assigneeId = target?.id || null; t.assigneeName = target?.displayName || null; t.updatedAt = nowIso();
    store.save();
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'tickets.assign', targetType: 'ticket', targetId: t.id, before: { assignee: before }, after: { assignee: t.assigneeName }, ip, ua, app: 'staff' });
    return ok(res, { ticket: { id: t.id, assigneeName: t.assigneeName } });
  }
  if (tkMatch && req.method === 'POST' && tkMatch[3] === 'status') {
    if (!hasPerm(staffAcc, 'tickets.change_status')) return denied();
    const t = store.data.tickets.find(x => x.id === tkMatch[1]);
    if (!t) return fail(res, 404, 'ticket_not_found');
    const allowed = ['new', 'open', 'waiting_staff', 'waiting_user', 'closed'];
    if (!allowed.includes(body.status)) return fail(res, 400, 'status_invalid', { allowed });
    const before = t.status;
    t.status = body.status; t.updatedAt = nowIso();
    store.save();
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'tickets.status', targetType: 'ticket', targetId: t.id, before, after: t.status, ip, ua, app: 'staff' });
    if (body.status === 'closed') {
      notify.emit('ticket_status', { accountId: t.userId }, { titleAr: 'تحديث على تذكرتك', bodyAr: `تم إغلاق التذكرة ${t.id}`, payload: { ticketId: t.id }, deepLink: `ayzr://ticket/${t.id}`, idempotencyKey: `tk_close:${t.id}` });
    }
    return ok(res, { ticket: { id: t.id, status: t.status } });
  }

  // ---- قوالب الردود ----
  if (p === '/staff/reply-templates' && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'tickets.view')) return denied();
    return ok(res, { items: store.data.templates });
  }
  if (p === '/staff/reply-templates' && req.method === 'POST') {
    if (!hasPerm(staffAcc, 'tickets.reply')) return denied();
    if (!body.title || !body.body) return fail(res, 400, 'title_and_body_required');
    const rec = { id: `t-${Date.now()}`, title: String(body.title).slice(0, 120), body: String(body.body).slice(0, 2000), createdBy: staffAcc.username };
    store.data.templates.push(rec); store.save();
    audit({ actorType: 'staff', actorId: staffAcc.id, actorName: staffAcc.username, action: 'templates.create', targetType: 'template', targetId: rec.id, ip, ua, app: 'staff' });
    return ok(res, { template: rec });
  }

  // ---- إشعارات الموظفين الداخلية ----
  if (p === '/staff/notifications' && req.method === 'GET') {
    const list = store.data.notifications.filter(n => n.userId === staffAcc.id);
    return ok(res, { items: list.slice(0, 50).map(n => ({ id: n.id, title: n.titleAr, body: n.bodyAr, read: !!n.readAt, created_at: n.createdAt, payload: n.payload })), unread: list.filter(n => !n.readAt).length });
  }
  if (p === '/staff/notifications/read' && req.method === 'POST') {
    for (const n of store.data.notifications) if (n.userId === staffAcc.id) n.readAt = nowIso();
    store.save();
    return ok(res, { ok: true });
  }

  // ---- التدقيق والتقارير ----
  if (p === '/staff/audit' && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'audit.view')) return denied();
    const r = audit.read({ limit: Math.min(200, parseInt(q.get('page_size') || '50', 10)), offset: (Math.max(1, parseInt(q.get('page') || '1', 10)) - 1) * 50 });
    return ok(res, { items: r.items, total: r.total, chain: audit.verify() });
  }
  if (p === '/staff/reports' && req.method === 'GET') {
    if (!hasPerm(staffAcc, 'reports.view')) return denied();
    const range = ['daily', 'weekly', 'monthly'].includes(q.get('range')) ? q.get('range') : 'weekly';
    const from = { daily: Date.now() - DAY, weekly: Date.now() - 7 * DAY, monthly: Date.now() - 30 * DAY }[range];
    const txs = store.data.transactions.filter(t => t.createdAt >= new Date(from).toISOString());
    const byCurrency = {};
    for (const t of txs.filter(x => x.status === 'completed')) {
      byCurrency[t.currency] = byCurrency[t.currency] || { currency: t.currency, rechargeTotal: 0, rechargeCount: 0, paymentsCount: 0 };
      if (t.type === 'recharge') { byCurrency[t.currency].rechargeTotal = Math.round((byCurrency[t.currency].rechargeTotal + t.amount) * 1e8) / 1e8; byCurrency[t.currency].rechargeCount++; }
      else byCurrency[t.currency].paymentsCount++;
    }
    return ok(res, { range, perCurrency: Object.values(byCurrency), newUsers: store.data.users.filter(u => u.registeredAt >= new Date(from).toISOString()).length, ticketsCreated: store.data.tickets.filter(t => t.createdAt >= new Date(from).toISOString()).length });
  }

  return null;
};

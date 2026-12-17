#!/usr/bin/env node
/**
 * AYZR Support — REFERENCE DEV SERVER (development only).
 *
 * Purpose: a local server that implements EXACTLY the staff API contract
 * documented in DOCUMENTATION/API_INTEGRATION_AR.md and catalogued in
 * lib/core/config/app_config.dart, so the app can be run, tested and
 * demonstrated end-to-end before the production backend endpoints are
 * confirmed/wired.
 *
 * ⚠️ NOT FOR PRODUCTION. The production AYZR backend remains the source of
 * truth; this file must never be deployed. It enforces the same server-side
 * permission rules the real backend must enforce (role → permission matrix,
 * MFA step, Idempotency-Key handling, audit trail), so the app's behavior
 * against it is representative.
 *
 * Usage:  node reference_server/server.js   (port 8901)
 *         API_BASE_URL=http://127.0.0.1:8901 flutter run ...
 *
 * Dev credentials (created by this script for local testing only):
 *   agent@ayzr.com    / Ayzr@2026   (MFA code: 246810)
 *   operator@ayzr.com / Ayzr@2026   (MFA code: 246810)
 *   manager@ayzr.com  / Ayzr@2026   (MFA code: 246810)
 */
'use strict';

const http = require('http');
const crypto = require('crypto');

const PORT = 8901;

// ---------------------------------------------------------------------------
// Dev fixture data (clearly local-test data; replaced by the real backend)
// ---------------------------------------------------------------------------
const PERMISSIONS = {
  agent: ['tickets.view', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes', 'users.search', 'users.view_details', 'subscriptions.view'],
  operator: null, // agent + below
  manager: null,  // operator + below
};
const OPERATOR_EXTRA = ['subscriptions.activate_pro', 'subscriptions.activate_vip', 'subscriptions.suspend', 'financial.view'];
const MANAGER_EXTRA = ['audit.view', 'reports.view', 'reports.export'];

const EMPLOYEES = [
  { id: 'emp-1', name: 'سارة الدعم', displayNameAr: 'سارة الدعم', email: 'agent@ayzr.com', password: 'Ayzr@2026', roles: ['agent'] },
  { id: 'emp-2', name: 'خالد التشغيل', displayNameAr: 'خالد التشغيل', email: 'operator@ayzr.com', password: 'Ayzr@2026', roles: ['operator'] },
  { id: 'emp-3', name: 'منى المديرة', displayNameAr: 'منى المديرة', email: 'manager@ayzr.com', password: 'Ayzr@2026', roles: ['manager'] },
];

function permsFor(roles) {
  const set = new Set();
  for (const r of roles) {
    (r === 'agent' ? PERMISSIONS.agent : r === 'operator' ? [...PERMISSIONS.agent, ...OPERATOR_EXTRA] : [...PERMISSIONS.agent, ...OPERATOR_EXTRA, ...MANAGER_EXTRA])
      .forEach((p) => set.add(p));
  }
  return [...set];
}

const TIERS = { free: 'FREE', pro: 'PRO', vip: 'VIP' };
const USERS = [
  { id: 'u-1001', name: 'أحمد المصري', email: 'ahmed@example.com', publicId: 'AYZ-88231', state: 'active', registeredAt: '2025-11-02T09:20:00Z', lastActivity: '2026-12-14T18:44:00Z', openTickets: 1, tier: 'pro', expiry: '2026-01-10T00:00:00Z', method: 'paid', activatedBy: 'خالد التشغيل' },
  { id: 'u-1002', name: 'ليلى حسن', email: 'layla@example.com', publicId: 'AYZ-77410', state: 'active', registeredAt: '2025-09-18T13:02:00Z', lastActivity: '2026-12-15T08:12:00Z', openTickets: 0, tier: 'vip', expiry: '2026-02-01T00:00:00Z', method: 'manual', activatedBy: 'منى المديرة' },
  { id: 'u-1003', name: 'يوسف العنزي', email: 'yousef@example.com', publicId: 'AYZ-90355', state: 'suspended', registeredAt: '2025-12-01T16:40:00Z', lastActivity: '2026-12-09T20:31:00Z', openTickets: 2, tier: 'free', expiry: null, method: null, activatedBy: null },
  { id: 'u-1004', name: 'مريم الشامي', email: 'mariam@example.com', publicId: 'AYZ-65120', state: 'active', registeredAt: '2026-01-05T10:00:00Z', lastActivity: '2026-12-15T07:02:00Z', openTickets: 0, tier: 'pro', expiry: '2026-12-20T00:00:00Z', method: 'paid', activatedBy: 'خالد التشغيل' },
  { id: 'u-1005', name: 'عبدالله الروقي', email: 'abdullah@example.com', publicId: 'AYZ-71009', state: 'active', registeredAt: '2026-02-11T11:30:00Z', lastActivity: '2026-12-13T22:14:00Z', openTickets: 0, tier: 'free', expiry: null, method: null, activatedBy: null },
];

const SUBSCRIPTIONS = [
  { id: 'sub-201', userId: 'u-1001', plan: 'pro', state: 'active', start: '2025-12-10T00:00:00Z', expiry: '2026-01-10T00:00:00Z', activationType: 'paid', activatedBy: 'خالد التشغيل', paymentTxId: 'tx-3301', createdAt: '2025-12-10T07:00:00Z' },
  { id: 'sub-202', userId: 'u-1002', plan: 'vip', state: 'active', start: '2026-01-01T00:00:00Z', expiry: '2026-02-01T00:00:00Z', activationType: 'manual', activatedBy: 'منى المديرة', paymentTxId: null, createdAt: '2026-01-01T06:15:00Z' },
  { id: 'sub-203', userId: 'u-1004', plan: 'pro', state: 'active', start: '2026-06-20T00:00:00Z', expiry: '2026-12-20T00:00:00Z', activationType: 'paid', activatedBy: 'خالد التشغيل', paymentTxId: 'tx-3310', createdAt: '2026-06-20T05:45:00Z' },
  { id: 'sub-204', userId: 'u-1003', plan: 'pro', state: 'suspended', start: '2026-02-01T00:00:00Z', expiry: '2026-03-01T00:00:00Z', activationType: 'manual', activatedBy: 'خالد التشغيل', paymentTxId: null, createdAt: '2026-02-01T08:00:00Z' },
  { id: 'sub-205', userId: 'u-1001', plan: 'pro', state: 'expired', start: '2025-11-01T00:00:00Z', expiry: '2025-12-01T00:00:00Z', activationType: 'paid', activatedBy: 'خالد التشغيل', paymentTxId: 'tx-3290', createdAt: '2025-11-01T06:00:00Z' },
];

const TRANSACTIONS = [
  { id: 'tx-3310', userId: 'u-1004', type: 'payment', currency: 'USDT', amount: 19, network: 'TRC20', walletAddress: 'TQn9Y2khDD95J42FQtQTdwVVRZqiTqAoUB', txid: '0x9f2c1a77b3e54d0c8a1f60e2d9b44711c2e3a8f5', status: 'completed', verification: 'verified', createdAt: '2026-06-20T05:30:00Z', confirmedAt: '2026-06-20T05:44:00Z', subscriptionId: 'sub-203', timeline: [{ text: 'created', at: '2026-06-20T05:30:00Z' }, { text: 'confirming', at: '2026-06-20T05:36:00Z' }, { text: 'completed', at: '2026-06-20T05:44:00Z' }] },
  { id: 'tx-3301', userId: 'u-1001', type: 'payment', currency: 'USDT', amount: 19, network: 'TRC20', walletAddress: 'TQn9Y2khDD95J42FQtQTdwVVRZqiTqAoUB', txid: '0x7ad21c9955ee0b4d3c8f11a0927743e5d6b8c2f4', status: 'completed', verification: 'verified', createdAt: '2025-12-10T06:40:00Z', confirmedAt: '2025-12-10T06:58:00Z', subscriptionId: 'sub-201', timeline: [{ text: 'created', at: '2025-12-10T06:40:00Z' }, { text: 'completed', at: '2025-12-10T06:58:00Z' }] },
  { id: 'tx-3325', userId: 'u-1002', type: 'recharge', currency: 'BTC', amount: 0.0042, network: 'BTC', walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', txid: 'b8f1c2e3d4a59677869584bf2a1c0d9e8f7a6b5c', status: 'completed', verification: 'verified', createdAt: '2026-11-28T09:12:00Z', confirmedAt: '2026-11-28T10:02:00Z', subscriptionId: null, timeline: [{ text: 'created', at: '2026-11-28T09:12:00Z' }, { text: 'completed', at: '2026-11-28T10:02:00Z' }] },
  { id: 'tx-3331', userId: 'u-1005', type: 'recharge', currency: 'USDT', amount: 120, network: 'BEP20', walletAddress: '0x8ba1f109551bD432803012645Ac136ddd64DBA72', txid: '0x3e5f6a7b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5', status: 'pending', verification: 'unverified', createdAt: '2026-12-15T06:20:00Z', confirmedAt: null, subscriptionId: null, timeline: [{ text: 'created', at: '2026-12-15T06:20:00Z' }] },
  { id: 'tx-3334', userId: 'u-1003', type: 'payment', currency: 'ETH', amount: 0.008, network: 'ERC20', walletAddress: '0x9AB2567dE4091fF2A8B3C4D5E6F70891A2B3C4D5', txid: '0x1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e', status: 'failed', verification: 'unverified', createdAt: '2026-12-02T14:00:00Z', confirmedAt: null, subscriptionId: null, timeline: [{ text: 'created', at: '2026-12-02T14:00:00Z' }, { text: 'failed', at: '2026-12-02T14:22:00Z' }] },
];

const TICKETS = [
  { id: 'tk-5001', userId: 'u-1001', subject: 'لم يتم تفعيل الباقة بعد الدفع', status: 'waiting_staff', priority: 'high', assigneeId: 'emp-1', assigneeName: 'سارة الدعم', createdAt: '2026-12-14T09:00:00Z', updatedAt: '2026-12-15T07:40:00Z' },
  { id: 'tk-5002', userId: 'u-1003', subject: 'الحساب موقوف والرصيد لم يُرجع', status: 'open', priority: 'high', assigneeId: null, assigneeName: null, createdAt: '2026-12-13T15:20:00Z', updatedAt: '2026-12-13T15:20:00Z' },
  { id: 'tk-5003', userId: 'u-1005', subject: 'سؤال عن خطة VIP Gold', status: 'new', priority: 'normal', assigneeId: null, assigneeName: null, createdAt: '2026-12-15T05:10:00Z', updatedAt: '2026-12-15T05:10:00Z' },
  { id: 'tk-4990', userId: 'u-1004', subject: 'طلب إيصال دفع شهر يونيو', status: 'closed', priority: 'low', assigneeId: 'emp-2', assigneeName: 'خالد التشغيل', createdAt: '2026-06-21T10:00:00Z', updatedAt: '2026-06-22T08:00:00Z' },
];

const MESSAGES = {
  'tk-5001': [
    { id: 'm-1', author: 'user', body: 'دفعت اشتراك Pro لكن الباقة لم تنشط بعد. هذا هو TXID: 0x7ad21c99...', createdAt: '2026-12-14T09:00:00Z', authorName: 'أحمد المصري' },
    { id: 'm-2', author: 'staff', body: 'أهلاً بك، تم استلام رقم المعاملة وجارٍ التحقق الآن.', createdAt: '2026-12-14T10:02:00Z', authorName: 'سارة الدعم' },
    { id: 'n-1', author: 'note', body: 'تحقق داخلي: الخادم أكد الدفع، بانتظار موافقة التشغيل على التفعيل.', createdAt: '2026-12-15T07:40:00Z', authorName: 'سارة الدعم' },
  ],
  'tk-5002': [
    { id: 'm-3', author: 'user', body: 'حسابي موقوف وما وصلني أي رصيد، ما الحل؟', createdAt: '2026-12-13T15:20:00Z', authorName: 'يوسف العنزي' },
  ],
  'tk-5003': [
    { id: 'm-4', author: 'user', body: 'ما الفرق بين VIP Gold والبرو؟', createdAt: '2026-12-15T05:10:00Z', authorName: 'عبدالله الروقي' },
  ],
  'tk-4990': [
    { id: 'm-5', author: 'user', body: 'أحتاج إيصال دفع يونيو.', createdAt: '2026-06-21T10:00:00Z', authorName: 'مريم الشامي' },
    { id: 'm-6', author: 'staff', body: 'تم إرسال الإيصال إلى بريدك المسجل.', createdAt: '2026-06-22T08:00:00Z', authorName: 'خالد التشغيل' },
  ],
};

const TEMPLATES = [
  { id: 't1', title: 'مشكلة تسجيل الدخول', body: 'أهلاً بك، بخصوص مشكلة تسجيل الدخول: تأكد من البريد المستخدم ثم أرسل لنا لقطة من الرسالة، وسنتابع فوراً.' },
  { id: 't2', title: 'مشكلة الاشتراك', body: 'أهلاً بك، بخصوص اشتراكك: سأراجع حالة الاشتراك والتفعيل الآن وأوافيك بالنتيجة خلال دقائق.' },
  { id: 't3', title: 'تأخر تفعيل الباقة', body: 'أهلاً بك، تم استلام طلبك ونعمل على التحقق من الدفع وإتمام التفعيل في أقرب وقت.' },
  { id: 't4', title: 'مشكلة الدفع', body: 'أهلاً بك، أرسل لنا رقم المعاملة (TXID) أو المعرف المرجعي لتتبع الحالة بدقة.' },
  { id: 't5', title: 'مشكلة الإشعارات', body: 'أهلاً بك، تأكد من تفعيل إشعارات التطبيق من إعدادات جهازك وسنتحقق من إعدادات حسابك.' },
  { id: 't6', title: 'مشكلة تقنية', body: 'أهلاً بك، وضّح لنا ما يحدث بالتفصيل مع لقطة شاشة إن أمكن.' },
  { id: 't7', title: 'طلب معلومات إضافية', body: 'أهلاً بك، نحتاج بعض المعلومات الإضافية حول حالتك لمساعدتك بشكل أفضل.' },
];

const NOTIFICATIONS = [
  { id: 'n1', kind: 'new_message', text: 'رد جديد من أحمد المصري على التذكرة tk-5001', read: false, at: '2026-12-15T07:41:00Z', ticketId: 'tk-5001', userId: 'u-1001' },
  { id: 'n2', kind: 'sla_breached', text: 'التذكرة tk-5002 تجاوزت وقت الاستجابة المستهدف', read: false, at: '2026-12-14T20:00:00Z', ticketId: 'tk-5002', userId: 'u-1003' },
  { id: 'n3', kind: 'subscription_needs_action', text: 'طلب تفعيل يدوي يحتاج مراجعة صلاحية أعلى', read: true, at: '2026-12-14T11:00:00Z', ticketId: null, userId: 'u-1002' },
  { id: 'n4', kind: 'approval_needed', text: 'عملية تعويض استثنائي بانتظار موافقة المدير', read: true, at: '2026-12-13T09:30:00Z', ticketId: null, userId: null },
];

const AUDIT = [
  { id: 'a1', action: 'staff.auth.login', result: 'success', operatorName: 'سارة الدعم', at: '2026-12-15T06:50:00Z', ip: '10.4.2.51', device: 'Pixel 8 / Android 15' },
  { id: 'a2', action: 'ticket.reply', result: 'success', operatorName: 'سارة الدعم', affectedUserName: 'أحمد المصري', reason: 'رد على استفسار الدفع', at: '2026-12-14T10:02:00Z', ip: '10.4.2.51', device: 'Pixel 8' },
  { id: 'a3', action: 'subscription.activate', result: 'success', operatorName: 'خالد التشغيل', affectedUserName: 'مريم الشامي', reason: 'تأكيد دفع USDT عبر tx-3310', oldValue: 'free', newValue: 'pro', at: '2026-06-20T05:50:00Z', ip: '10.4.9.7', device: 'iPhone 14 / iOS 18' },
  { id: 'a4', action: 'subscription.suspend', result: 'denied', operatorName: 'سارة الدعم', affectedUserName: 'يوسف العنزي', reason: 'محاولة إيقاف دون صلاحية', at: '2026-12-13T16:00:00Z', ip: '10.4.2.51', device: 'Pixel 8' },
  { id: 'a5', action: 'financial.view', result: 'success', operatorName: 'خالد التشغيل', affectedUserName: 'مريم الشامي', reason: 'مراجعة سجل المدفوعات للتذكرة tk-4990', at: '2026-06-21T10:10:00Z', ip: '10.4.9.7', device: 'iPhone 14' },
];

// ---------------------------------------------------------------------------
// Server-side mutable audit log (append-only from the API's perspective)
// ---------------------------------------------------------------------------
const liveAudit = [...AUDIT];
let auditSeq = AUDIT.length + 1;

function audit(action, result, emp, affectedName, reason, oldV, newV) {
  liveAudit.unshift({
    id: `a${auditSeq++}`, action, result, operatorName: emp ? emp.name : null,
    affectedUserName: affectedName || null, reason: reason || null,
    oldValue: oldV || null, newValue: newV || null,
    at: new Date().toISOString(), ip: '127.0.0.1', device: 'reference-server',
  });
}

// ---------------------------------------------------------------------------
// Sessions: token → employee. Idempotency keys are replayed as no-ops.
// ---------------------------------------------------------------------------
const sessions = new Map();
const idempotent = new Map();
const MFA = new Map(); // mfaTicket → employee
const DEV_MFA_CODE = '246810';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function json(res, status, body) {
  const buf = Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': buf.length });
  res.end(buf);
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
    });
  });
}

function paginate(arr, q) {
  const page = Math.max(1, parseInt(q.get('page') || '1', 10));
  const pageSize = Math.max(1, parseInt(q.get('pageSize') || '20', 10));
  const items = arr.slice((page - 1) * pageSize, page * pageSize);
  return { items, page, totalPages: Math.max(1, Math.ceil(arr.length / pageSize)) };
}

function userById(id) { return USERS.find((u) => u.id === id); }
function userName(id) { return userById(id)?.name ?? null; }

function txToApi(t) {
  const u = userById(t.userId);
  return { ...t, userName: u?.name, publicId: u?.publicId };
}

function subToApi(s) {
  return { ...s, userName: userName(s.userId) };
}

function ticketToApi(t) {
  const u = userById(t.userId);
  return { ...t, userName: u?.name, lastMessage: (MESSAGES[t.id] || []).slice(-1)[0]?.body ?? null };
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const p = url.pathname;
  const q = url.searchParams;
  const method = req.method;

  // CORS for local web preview
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Idempotency-Key');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (method === 'OPTIONS') return json(res, 204, {});

  // ---- auth ----------------------------------------------------------------
  if (p === '/staff/auth/login' && method === 'POST') {
    const b = await readBody(req);
    const emp = EMPLOYEES.find((e) => e.email === (b.email || '').trim().toLowerCase() && e.password === b.password);
    if (!emp) { audit('staff.auth.login', 'denied', null, null, `email=${b.email}`); return json(res, 401, { message: 'invalid_credentials' }); }
    const ticket = crypto.randomBytes(8).toString('hex');
    MFA.set(ticket, emp);
    return json(res, 200, { mfaRequired: true, mfaTicket: ticket });
  }

  if (p === '/staff/auth/mfa/verify' && method === 'POST') {
    const b = await readBody(req);
    const emp = MFA.get(b.mfaTicket);
    if (!emp || (b.code || '').trim() !== DEV_MFA_CODE) return json(res, 401, { message: 'invalid_mfa' });
    MFA.delete(b.mfaTicket);
    const token = crypto.randomBytes(16).toString('hex');
    sessions.set(token, emp);
    audit('staff.auth.login', 'success', emp, null, null);
    return json(res, 200, { token, employee: { id: emp.id, name: emp.name, displayNameAr: emp.displayNameAr, email: emp.email, roles: emp.roles, permissions: permsFor(emp.roles) } });
  }

  // ---- guarded surface -------------------------------------------------------
  const auth = req.headers['authorization'] || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const emp = token ? sessions.get(token) : null;
  const guard = (perm) => emp && permsFor(emp.roles).includes(perm);

  if (p.startsWith('/staff/') && !emp) return json(res, 401, { message: 'unauthorized' });

  if (p === '/staff/auth/me' && method === 'GET') {
    return json(res, 200, { id: emp.id, name: emp.name, displayNameAr: emp.displayNameAr, email: emp.email, roles: emp.roles, permissions: permsFor(emp.roles) });
  }
  if (p === '/staff/auth/logout' && method === 'POST') {
    sessions.delete(token);
    audit('staff.auth.logout', 'success', emp, null, null);
    return json(res, 200, { ok: true });
  }
  if (p === '/staff/auth/password' && method === 'POST') {
    audit('staff.settings', 'success', emp, null, 'password rotate');
    return json(res, 200, { ok: true });
  }

  // ---- dashboard -------------------------------------------------------------
  if (p === '/staff/dashboard' && method === 'GET') {
    return json(res, 200, {
      totalUsers: USERS.length,
      activeUsers: USERS.filter((u) => u.state === 'active').length,
      ticketsOpen: TICKETS.filter((t) => ['new', 'open'].includes(t.status)).length,
      ticketsInProgress: TICKETS.filter((t) => t.status === 'waiting_staff' || t.status === 'waiting_user').length,
      ticketsAwaitingStaff: TICKETS.filter((t) => t.status === 'waiting_staff' || t.status === 'new').length,
      ticketsClosed: TICKETS.filter((t) => t.status === 'closed').length,
      activeSubscriptions: SUBSCRIPTIONS.filter((s) => s.state === 'active').length,
      proSubscriptions: SUBSCRIPTIONS.filter((s) => s.state === 'active' && s.plan === 'pro').length,
      vipSubscriptions: SUBSCRIPTIONS.filter((s) => s.state === 'active' && s.plan === 'vip').length,
      suspendedSubscriptions: SUBSCRIPTIONS.filter((s) => s.state === 'suspended').length,
      pendingReviews: 1,
    });
  }
  if (p === '/staff/activity' && method === 'GET') {
    return json(res, 200, { items: [
      { id: 'x1', kind: 'new_message', text: 'رسالة جديدة على تذكرة tk-5001 من أحمد المصري', at: '2026-12-15T07:41:00Z', operatorName: null, userId: 'u-1001' },
      { id: 'x2', kind: 'recharge_logged', text: 'تعبئة USDT بقيمة 120 من عبدالله الروقي (معلقة)', at: '2026-12-15T06:20:00Z', operatorName: null, userId: 'u-1005' },
      { id: 'x3', kind: 'subscription_activated', text: 'تفعيل VIP Gold للمستخدم ليلى حسن', at: '2026-01-01T06:20:00Z', operatorName: 'منى المديرة', userId: 'u-1002' },
      { id: 'x4', kind: 'new_user', text: 'مستخدم جديد: عبدالله الروقي', at: '2026-02-11T11:30:00Z', operatorName: null, userId: 'u-1005' },
      { id: 'x5', kind: 'tx_status_updated', text: 'المعاملة tx-3334 أصبحت فاشلة', at: '2026-12-02T14:22:00Z', operatorName: null, userId: 'u-1003' },
    ] });
  }

  // ---- users -----------------------------------------------------------------
  if (p === '/staff/users' && method === 'GET') {
    if (!guard('users.search')) return json(res, 403, { message: 'forbidden' });
    let list = [...USERS];
    const s = (q.get('q') || '').toLowerCase();
    if (s) list = list.filter((u) => [u.name, u.email, u.publicId, u.id].some((v) => v.toLowerCase().includes(s)));
    const tier = q.get('tier'); if (tier && tier !== 'all') list = list.filter((u) => u.tier === tier);
    const st = q.get('status');
    if (st && st !== 'all') {
      if (st === 'expiring') list = list.filter((u) => u.tier !== 'free' && new Date(u.expiry) - Date.now() < 14 * 864e5 && new Date(u.expiry) > Date.now());
      else if (st === 'expired') list = list.filter((u) => u.tier !== 'free' && new Date(u.expiry) <= Date.now());
      else list = list.filter((u) => u.state === st);
    }
    return json(res, 200, paginate(list.map((u) => ({ ...u, hasOpenTickets: u.openTickets > 0 })), q));
  }

  if (p.startsWith('/staff/users/') && method === 'GET') {
    if (!guard('users.view_details')) return json(res, 403, { message: 'forbidden' });
    const u = userById(p.split('/').pop());
    if (!u) return json(res, 404, { message: 'not_found' });
    audit('sensitive.open', 'success', emp, u.name, 'user profile opened');
    const subs = SUBSCRIPTIONS.filter((s) => s.userId === u.id);
    const txs = TRANSACTIONS.filter((t) => t.userId === u.id);
    const byCur = {};
    for (const t of txs.filter((x) => x.type === 'recharge' && x.status === 'completed')) {
      byCur[t.currency] = byCur[t.currency] || { currency: t.currency, rechargeTotal: 0, rechargeCount: 0 };
      byCur[t.currency].rechargeTotal += t.amount;
      byCur[t.currency].rechargeCount += 1;
    }
    const payments = txs.filter((t) => t.type === 'payment');
    return json(res, 200, {
      id: u.id, name: u.name, email: u.email, publicId: u.publicId,
      registeredAt: u.registeredAt, lastActivity: u.lastActivity,
      state: u.state, tier: u.tier,
      subscription: subs[0] ? {
        tier: subs[0].plan, state: subs[0].state, start: subs[0].start, expiry: subs[0].expiry,
        activationMethod: subs[0].activationType, activatedBy: subs[0].activatedBy,
        changes: subs.map((s) => ({ text: `${s.plan} → ${s.state}`, at: s.createdAt, operatorName: s.activatedBy })),
      } : { tier: 'free', state: 'active', changes: [] },
      financial: {
        byCurrency: Object.values(byCur),
        rechargesCount: txs.filter((t) => t.type === 'recharge').length,
        paymentsCount: payments.length,
        paymentsSuccess: payments.filter((t) => t.status === 'completed').length,
        paymentsPending: payments.filter((t) => t.status === 'pending').length,
        paymentsFailed: payments.filter((t) => t.status === 'failed').length,
        lastTransaction: txs[0] ? txToApi(txs[0]) : null,
      },
    });
  }

  // ---- subscriptions -----------------------------------------------------------
  if (p === '/staff/subscriptions' && method === 'GET') {
    if (!guard('subscriptions.view')) return json(res, 403, { message: 'forbidden' });
    let list = SUBSCRIPTIONS.map(subToApi);
    const uid = q.get('userId'); if (uid) list = list.filter((s) => s.userId === uid);
    const usr = q.get('q'); if (usr) list = list.filter((s) => (s.userName || '').includes(usr));
    const plan = q.get('plan'); if (plan && plan !== 'all') list = list.filter((s) => s.plan === plan);
    const st = q.get('status'); if (st && st !== 'all') list = list.filter((s) => s.state === st);
    return json(res, 200, paginate(list, q));
  }

  if (p === '/staff/subscriptions/activate' && method === 'POST') {
    const idem = req.headers['idempotency-key'];
    if (idem && idempotent.has(idem)) return json(res, 200, idempotent.get(idem));
    if (!guard('subscriptions.activate_pro') && !guard('subscriptions.activate_vip')) { audit('subscription.activate', 'denied', emp, null, 'no permission'); return json(res, 403, { message: 'forbidden' }); }
    const b = await readBody(req);
    const plan = (b.plan || '').toLowerCase();
    if (plan === 'pro' && !guard('subscriptions.activate_pro')) return json(res, 403, { message: 'forbidden' });
    if (plan === 'vip' && !guard('subscriptions.activate_vip')) return json(res, 403, { message: 'forbidden' });
    const u = userById(b.userId);
    if (!u) return json(res, 404, { message: 'user_not_found' });
    const type = b.activationType || 'paid';
    if (type === 'paid') {
      const tx = TRANSACTIONS.find((t) => t.id === (b.paymentTxId || '').trim());
      if (!tx || tx.status !== 'completed' || tx.verification !== 'verified') {
        audit('subscription.activate', 'denied', emp, u.name, 'payment not verified');
        return json(res, 409, { message: 'payment_not_confirmed' });
      }
    }
    if ((type === 'manual' || type === 'comp') && !emp.roles.includes('manager')) {
      audit('subscription.activate', 'denied', emp, u.name, `manual/comp requires manager (${type})`);
      return json(res, 403, { message: 'manager_required' });
    }
    if (!b.reason) return json(res, 400, { message: 'reason_required' });
    const months = Math.max(1, parseInt(b.months || '1', 10));
    const start = b.startAt ? new Date(b.startAt) : new Date();
    const expiry = new Date(start); expiry.setMonth(expiry.getMonth() + months);
    const rec = {
      id: `sub-${300 + SUBSCRIPTIONS.length}`, userId: u.id, plan, state: 'active',
      start: start.toISOString(), expiry: expiry.toISOString(), activationType: type,
      activatedBy: emp.name, paymentTxId: (b.paymentTxId || '').trim() || null,
      createdAt: new Date().toISOString(),
    };
    SUBSCRIPTIONS.unshift(rec);
    u.tier = plan; u.expiry = rec.expiry; u.method = type; u.activatedBy = emp.name;
    audit('subscription.activate', 'success', emp, u.name, b.reason, u.tier, plan);
    const resp = { subscription: subToApi(rec) };
    if (idem) idempotent.set(idem, resp);
    return json(res, 200, resp);
  }

  if (p === '/staff/subscriptions/suspend' && method === 'POST') {
    const idem = req.headers['idempotency-key'];
    if (idem && idempotent.has(idem)) return json(res, 200, idempotent.get(idem));
    if (!guard('subscriptions.suspend')) { audit('subscription.suspend', 'denied', emp, null, 'no permission'); return json(res, 403, { message: 'forbidden' }); }
    const b = await readBody(req);
    const sub = SUBSCRIPTIONS.find((s) => s.id === (b.subscriptionId || '').trim());
    if (!sub) return json(res, 404, { message: 'not_found' });
    if (!b.reason) return json(res, 400, { message: 'reason_required' });
    const old = sub.state;
    if (b.mode === 'cancelAtEnd') sub.state = 'cancelled';
    else if (b.mode === 'fix') sub.state = 'active';
    else sub.state = 'suspended';
    audit('subscription.suspend', 'success', emp, userName(sub.userId), b.reason, old, sub.state);
    const resp = { subscription: subToApi(sub) };
    if (idem) idempotent.set(idem, resp);
    return json(res, 200, resp);
  }

  // ---- financial (read-only) ----------------------------------------------------
  if (p === '/staff/financial/transactions' && method === 'GET') {
    if (!guard('financial.view')) return json(res, 403, { message: 'forbidden' });
    let list = TRANSACTIONS.map(txToApi);
    const uid = q.get('userId'); if (uid) list = list.filter((t) => t.userId === uid);
    const type = q.get('type'); if (type && type !== 'all') list = list.filter((t) => t.type === type);
    const cur = q.get('currency'); if (cur && cur !== 'all') list = list.filter((t) => t.currency === cur);
    const net = q.get('network'); if (net && net !== 'all') list = list.filter((t) => t.network === net);
    const st = q.get('status'); if (st && st !== 'all') list = list.filter((t) => t.status === st);
    const s = (q.get('q') || '').toLowerCase();
    if (s) list = list.filter((t) => [t.id, t.txid, t.userName, t.userId].some((v) => v && v.toLowerCase().includes(s)));
    audit('financial.view', 'success', emp, null, `list page=${q.get('page') || 1}`);
    return json(res, 200, paginate(list, q));
  }

  if (p.startsWith('/staff/financial/transactions/') && method === 'GET') {
    if (!guard('financial.view')) return json(res, 403, { message: 'forbidden' });
    const t = TRANSACTIONS.find((x) => x.id === p.split('/').pop());
    if (!t) return json(res, 404, { message: 'not_found' });
    audit('financial.view', 'success', emp, userName(t.userId), `detail ${t.id}`);
    return json(res, 200, txToApi(t));
  }

  if (p === '/staff/financial/summary' && method === 'GET') {
    if (!guard('financial.view')) return json(res, 403, { message: 'forbidden' });
    const byCur = {};
    for (const t of TRANSACTIONS.filter((x) => x.type === 'recharge' && x.status === 'completed')) {
      byCur[t.currency] = byCur[t.currency] || { currency: t.currency, rechargeTotal: 0, rechargeCount: 0 };
      byCur[t.currency].rechargeTotal += t.amount;
      byCur[t.currency].rechargeCount += 1;
    }
    return json(res, 200, { byCurrency: Object.values(byCur) });
  }

  // ---- tickets --------------------------------------------------------------------
  if (p === '/staff/tickets' && method === 'GET') {
    if (!guard('tickets.view')) return json(res, 403, { message: 'forbidden' });
    let list = TICKETS.map(ticketToApi);
    const st = q.get('status'); if (st && st !== 'all') list = list.filter((t) => t.status === st);
    const s = (q.get('q') || '').toLowerCase();
    if (s) list = list.filter((t) => [t.subject, t.userName, t.id].some((v) => v && v.toLowerCase().includes(s)));
    return json(res, 200, paginate(list, q));
  }

  if (p.startsWith('/staff/tickets/') && !p.endsWith('/messages') && !p.endsWith('/notes') && !p.endsWith('/assign') && !p.endsWith('/status') && method === 'GET') {
    if (!guard('tickets.view')) return json(res, 403, { message: 'forbidden' });
    const id = p.split('/')[3];
    const t = TICKETS.find((x) => x.id === id);
    if (!t) return json(res, 404, { message: 'not_found' });
    return json(res, 200, { ticket: ticketToApi(t), messages: MESSAGES[id] || [] });
  }

  if (p.startsWith('/staff/tickets/') && p.endsWith('/messages') && method === 'GET') {
    if (!guard('tickets.view')) return json(res, 403, { message: 'forbidden' });
    const id = p.split('/')[3];
    const t = TICKETS.find((x) => x.id === id);
    return json(res, 200, { ticket: ticketToApi(t), messages: MESSAGES[id] || [] });
  }

  if (p.startsWith('/staff/tickets/') && p.endsWith('/messages') && method === 'POST') {
    if (!guard('tickets.reply')) return json(res, 403, { message: 'forbidden' });
    const id = p.split('/')[3];
    const b = await readBody(req);
    if (!b.body) return json(res, 400, { message: 'body_required' });
    const msg = { id: `m-${Date.now()}`, author: 'staff', body: b.body, createdAt: new Date().toISOString(), authorName: emp.name };
    (MESSAGES[id] = MESSAGES[id] || []).push(msg);
    const t = TICKETS.find((x) => x.id === id);
    if (t) { t.updatedAt = msg.createdAt; t.status = 'waiting_user'; }
    audit('ticket.reply', 'success', emp, userName(t?.userId), b.body.slice(0, 60));
    return json(res, 200, msg);
  }

  if (p.startsWith('/staff/tickets/') && p.endsWith('/notes') && method === 'POST') {
    if (!guard('tickets.internal_notes')) return json(res, 403, { message: 'forbidden' });
    const id = p.split('/')[3];
    const b = await readBody(req);
    if (!b.body) return json(res, 400, { message: 'body_required' });
    const note = { id: `n-${Date.now()}`, author: 'note', body: b.body, createdAt: new Date().toISOString(), authorName: emp.name };
    (MESSAGES[id] = MESSAGES[id] || []).push(note);
    return json(res, 200, note);
  }

  if (p.startsWith('/staff/tickets/') && p.endsWith('/assign') && method === 'POST') {
    if (!guard('tickets.assign')) return json(res, 403, { message: 'forbidden' });
    const id = p.split('/')[3];
    const b = await readBody(req);
    const t = TICKETS.find((x) => x.id === id);
    if (!t) return json(res, 404, { message: 'not_found' });
    const target = EMPLOYEES.find((e) => e.id === (b.assigneeId || emp.id));
    t.assigneeId = target.id; t.assigneeName = target.name;
    audit('ticket.status', 'success', emp, userName(t.userId), `assigned to ${target.name}`);
    return json(res, 200, { ticket: ticketToApi(t) });
  }

  if (p.startsWith('/staff/tickets/') && p.endsWith('/status') && method === 'POST') {
    if (!guard('tickets.change_status')) return json(res, 403, { message: 'forbidden' });
    const id = p.split('/')[3];
    const b = await readBody(req);
    const t = TICKETS.find((x) => x.id === id);
    if (!t) return json(res, 404, { message: 'not_found' });
    const old = t.status;
    t.status = b.status || t.status; t.updatedAt = new Date().toISOString();
    audit('ticket.status', 'success', emp, userName(t.userId), b.reason, old, t.status);
    return json(res, 200, { ticket: ticketToApi(t) });
  }

  if (p === '/staff/reply-templates' && method === 'GET') {
    return json(res, 200, { items: TEMPLATES });
  }

  // ---- notifications ----------------------------------------------------------------
  if (p === '/staff/notifications' && method === 'GET') return json(res, 200, paginate(NOTIFICATIONS, q));
  if (p === '/staff/notifications/read' && method === 'POST') {
    NOTIFICATIONS.forEach((n) => (n.read = true));
    return json(res, 200, { ok: true });
  }

  // ---- audit ---------------------------------------------------------------------------
  if (p === '/staff/audit' && method === 'GET') {
    if (!guard('audit.view')) return json(res, 403, { message: 'forbidden' });
    let list = [...liveAudit];
    const op = q.get('operator'); if (op) list = list.filter((a) => (a.operatorName || '').includes(op));
    const au = q.get('affectedUser'); if (au) list = list.filter((a) => (a.affectedUserName || '').includes(au));
    const ac = q.get('action'); if (ac && ac !== 'all') list = list.filter((a) => a.action === ac);
    return json(res, 200, paginate(list, q));
  }

  // ---- reports ---------------------------------------------------------------------------
  if (p === '/staff/reports' && method === 'GET') {
    if (!guard('reports.view')) return json(res, 403, { message: 'forbidden' });
    const resolved = TICKETS.filter((t) => t.status === 'closed').length;
    return json(res, 200, {
      from: '2026-11-15T00:00:00Z', to: new Date().toISOString(),
      ticketsReceived: TICKETS.length, ticketsResolved: resolved,
      avgFirstResponseMin: 34, avgResolutionMin: 220,
      activatedSubs: SUBSCRIPTIONS.filter((s) => s.state === 'active').length,
      suspendedSubs: SUBSCRIPTIONS.filter((s) => s.state === 'suspended').length,
      proCount: SUBSCRIPTIONS.filter((s) => s.state === 'active' && s.plan === 'pro').length,
      vipCount: SUBSCRIPTIONS.filter((s) => s.state === 'active' && s.plan === 'vip').length,
      team: EMPLOYEES.map((e, i) => ({ name: e.name, received: 2 - i > 0 ? 3 - i : 1, resolved: i === 0 ? 2 : 1, avgFirstResponseMin: 25 + i * 9, avgResolutionMin: 180 + i * 40 })),
      byCurrency: [
        { currency: 'USDT', paymentsTotal: 38, rechargesTotal: 120, rechargesCount: 2, pendingCount: 1, failedCount: 1 },
        { currency: 'BTC', paymentsTotal: 0, rechargesTotal: 0.0042, rechargesCount: 1, pendingCount: 0, failedCount: 0 },
        { currency: 'ETH', paymentsTotal: 0, rechargesTotal: 0, rechargesCount: 0, pendingCount: 0, failedCount: 1 },
      ],
    });
  }
  if (p === '/staff/reports/export' && method === 'POST') {
    if (!guard('reports.export')) return json(res, 403, { message: 'forbidden' });
    const b = await readBody(req);
    audit('report.export', 'success', emp, null, `report=${b.report} range=${b.range} format=${b.format}`);
    return json(res, 200, { ok: true, job: 'dev-export', format: b.format });
  }

  return json(res, 404, { message: 'no_route' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`AYZR Support reference server (DEV ONLY) on http://127.0.0.1:${PORT}`);
  console.log('Staff accounts: agent@ayzr.com / operator@ayzr.com / manager@ayzr.com — password Ayzr@2026 — MFA 246810');
});

'use strict';
/** اختبارات المصادقة والأمان والصلاحيات: دخول MFA، قفل المحاولات، CSRF، RBAC على الخادم، حماية المالك. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client, OWNER, STAFF, FINANCE } = require('./helpers.js');

const PORT = 9601;
let srv;

test.before(async () => { srv = await startServer(PORT); });
test.after(() => srv.kill());

test('دخول: كلمة مرور خاطئة → 401', async () => {
  const r = await fetch(`${srv.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: OWNER.email, password: 'wrong' }) });
  assert.equal(r.status, 401);
  assert.equal((await r.json()).message, 'invalid_credentials');
});

test('دخول: كلمة مرور صحيحة بدون MFA لا تمنح جلسة (خطوة أولى فقط)', async () => {
  const r = await fetch(`${srv.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: OWNER.email, password: OWNER.password }) });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.mfaRequired, true);
  assert.ok(j.mfaTicket);
});

test('دخول: MFA خاطئ → 401', async () => {
  const l = await fetch(`${srv.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: OWNER.email, password: OWNER.password }) }).then(r => r.json());
  const r = await fetch(`${srv.base}/api/auth/mfa`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: l.mfaTicket, code: '000000' }) });
  assert.equal(r.status, 401);
  assert.equal((await r.json()).message, 'invalid_mfa_code');
});

test('دخول المالك الكامل: كلمة مرور + TOTP صحيح → جلسة وCSRF', async () => {
  const c = await new Client(srv, OWNER.email, OWNER.password).login();
  const me = await c.json('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.account.isOwner, true);
  assert.ok(me.body.csrf);
});

test('بلا جلسة: كل مسارات الإدارة → 401', async () => {
  const r = await fetch(`${srv.base}/api/overview/dashboard`);
  assert.equal(r.status, 401);
});

test('CSRF: تغيير بلا توكن → 403 csrf_required', async () => {
  const c = await new Client(srv, OWNER.email, OWNER.password).login();
  const r = await fetch(`${srv.base}/api/settings/security.session_idle_minutes`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Cookie: c.cookie }, body: JSON.stringify({ value: 45, reason: 'اختبار بلا توكن' }),
  });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).message, 'csrf_required');
});

test('Origin مغاير للطلب المغيّر → 403 origin_rejected', async () => {
  const c = await new Client(srv, OWNER.email, OWNER.password).login();
  const r = await c.raw('PATCH', '/api/settings/security.session_idle_minutes', { value: 45, reason: 'اختبار origin' }, { Origin: 'https://evil.example.com' });
  assert.equal(r.status, 403);
});

test('RBAC: موظف دعم لا يرى المالية ولا التدقيق ولا يعدل الموظفين', async () => {
  const a = await new Client(srv, STAFF.email, STAFF.password).login();
  const fin = await a.json('/api/finance/transactions');
  assert.equal(fin.status, 403);
  const aud = await a.json('/api/security/audit');
  assert.equal(aud.status, 403);
  const staffW = await a.patch('/api/staff/emp-102', { name: 'مخترق', reason: 'محاولة تعديل دون صلاحية' });
  assert.equal(staffW.status, 403);
  const usersRead = await a.json('/api/users');
  assert.equal(usersRead.status, 200); // users.read مسموح لموظف الدعم
});

test('RBAC: مدير مالي يرى المالية ولا يعدل المحتوى', async () => {
  const f = await new Client(srv, FINANCE.email, FINANCE.password).login();
  const fin = await f.json('/api/finance/overview');
  assert.equal(fin.status, 200);
  const content = await f.patch('/api/content/pages/pg-about', { changes: { titleAr: 'x' }, reason: 'محاولة تعديل محتوى' });
  assert.equal(content.status, 403);
});

test('حماية المالك: لا تعديل ولا تعطيل لحساب المالك عبر مسارات الموظفين', async () => {
  const c = await new Client(srv, OWNER.email, OWNER.password).login();
  const r1 = await c.patch('/api/staff/owner-root', { name: 'تعديل المالك', reason: 'محاولة تعديل حساب المالك — يجب أن ترفض' });
  assert.equal(r1.status, 403);
  const j1 = await r1.json();
  assert.equal(j1.message, 'owner_account_immutable');
});

test('حماية المالك: دور owner لا يُمنح لأحد', async () => {
  const c = await new Client(srv, OWNER.email, OWNER.password).login().then(x => x.elevate());
  const r = await c.patch('/api/staff/emp-102', { roles: ['owner'], reason: 'محاولة منح دور المالك' });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).message, 'owner_role_not_assignable');
});

test('منع تدرج الصلاحيات: لا يرى بلا صلاحية، ولا يمنح ما لا يمتلكه', async () => {
  // 1) مدير مالي بلا staff.write → 403 forbidden من البوابة
  const f = await new Client(srv, FINANCE.email, FINANCE.password).login();
  const denied = await f.post('/api/staff', { name: 'مزوّر', email: 'fake@ayzr.com', roles: ['super_admin'], password: 'Ayzr@Fake#2026', reason: 'محاولة إنشاء موظف بلا صلاحية' });
  assert.equal(denied.status, 403);
  // 2) Super Admin لديه staff.write لكنه لا يملك security.policies → لا يستطيع منحها (قاعدة الخادم)
  const m = await new Client(srv, 'manager@ayzr.com', 'Ayzr@2026').login();
  const r = await m.post('/api/staff', { name: 'مزوّر 2', email: 'fake2@ayzr.com', roles: ['support_agent'], extraPermissions: ['security.policies'], password: 'Ayzr@Fake#2026', reason: 'محاولة منح صلاحية لا يمتلكها الفاعل' });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).message, 'cannot_grant_permissions_you_do_not_have');
});

test('الإعدادات المحمية: MFA المالك ومستويات الاشتراك لا تُعدل', async () => {
  const c = await new Client(srv, OWNER.email, OWNER.password).login().then(x => x.elevate());
  const r1 = await c.patch('/api/settings/security.mfa_required_owner', { value: false, reason: 'محاولة تعطيل MFA المالك — محظورة' });
  assert.equal(r1.status, 403);
  const r2 = await c.patch('/api/settings/subscriptions.tiers', { value: ['FREE', 'PRO', 'VIP GOLD', 'PLUS'], reason: 'محاولة إضافة مستوى Plus — محظورة' });
  assert.equal(r2.status, 403);
  assert.equal((await r2.json()).message, 'setting_protected');
});

test('تحديد المعدل: محاولات دخول متكررة الفشل → قفل مؤقت', async () => {
  // استخدام حساب مخصص حتى لا يُقفل المالك لبقية الاختبارات
  for (let i = 0; i < 5; i++) {
    await fetch(`${srv.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'agent2@ayzr.com', password: 'bad-' + i }) });
  }
  const r = await fetch(`${srv.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'agent2@ayzr.com', password: 'Ayzr@2026' }) });
  assert.equal(r.status, 429);
  assert.equal((await r.json()).message, 'login_locked');
});

test('تسجيل الدخول الفاشل يظهر في سجل الدخول', async () => {
  const c = await new Client(srv, OWNER.email, OWNER.password).login();
  const r = await c.json('/api/security/login-history?result=failed&pageSize=50');
  assert.equal(r.status, 200);
  assert.ok(r.body.items.some(l => l.result === 'failed'));
});

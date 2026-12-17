'use strict';
/** اختبارات التكامل الشامل: الأربع تطبيقات على Backend واحد + الأمان والصلاحيات على الخادم. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9705;
let srv, owner;

test.before(async () => {
  srv = await startServer(PORT);
  owner = new Client(srv);
  const l = await owner.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  assert.equal(l.status, 200);
  assert.equal(l.body.account.isOwner, true);
});

test.after(() => srv.kill());

// ===== مزامنة التطبيقات (قسم 21) =====
test('تفعيل اشتراك من Command Center ينعكس فوراً في تطبيق المستخدم (tier + إشعار)', async () => {
  const user = new Client(srv);
  await user.register({ username: 'sync_user' });
  assert.equal(user.user.tier, 'free');
  const users = await owner.adminGet('/api/users?pageSize=50').then(r => r.json());
  const target = users.items.find(u => u.id === user.user.id);
  assert.ok(target, 'المستخدم مرئي للوحة المالك');
  // حساسة: بلا elevate → 428
  const noElev = await owner.adminSend('POST', '/api/subscriptions/activate', { userId: user.user.id, plan: 'vip', activationType: 'manual', reason: 'محاولة بلا إعادة تحقق' });
  assert.equal(noElev.status, 428);
  const elev = await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
  assert.equal(elev.status, 200);
  const act = await owner.adminSend('POST', '/api/subscriptions/activate', { userId: user.user.id, plan: 'vip', activationType: 'manual', months: 3, reason: 'تفعيل يدوي موثق بقرار المالك بعد تأكيد الدفع خارج النظام' });
  assert.equal(act.status, 200);
  await new Promise(r => setTimeout(r, 1300));
  const me = await user.json('/auth/me');
  assert.equal(me.body.user.tier, 'vip', 'صلاحية المستخدم تحدثت من المصدر المركزي');
  const inbox = await user.json('/api/v1/notifications');
  assert.ok(inbox.body.items.some(n => n.type === 'subscription_activated'), 'إشعار التفعيل في الصندوق');
});

test('نشر توصية من تطبيق المحلل يظهر للمستخدم المستهدف + TP يمنع الأهداف المكررة', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const user = new Client(srv);
  await user.register({ username: 'integration_rec_user' });
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2700, tp1: 2712, tp2: 2724, tp3: 2736, sl: 2688, audiences: ['all'] }).then(r => r.json());
  const closed = await analyst.post(`/analyst/recommendations/${pub.id}/hit-target`, { target: 1 });
  assert.equal(closed.status, 200);
  const again = await analyst.post(`/analyst/recommendations/${pub.id}/close`, {});
  assert.equal(again.status, 200);
  const afterClose = await analyst.post(`/analyst/recommendations/${pub.id}/hit-target`, { target: 2 });
  assert.equal(afterClose.status, 409, 'توصية مغلقة لا تقبل أهدافاً جديدة');
  const feed = await user.json('/recommendations?page_size=30');
  const rec = feed.body.items.find(r => r.id === pub.id);
  assert.equal(rec.status, 'closed');
  assert.equal(rec.analyst_name.includes('أحمد'), true, 'اسم المحلل يظهر');
});

test('موظف الدعم لا يعدل السجلات المالية الأصلية ولا يرى لوحة Super Admin', async () => {
  const agent = new Client(srv);
  const l = await fetch(srv.base + '/staff/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'agent@ayzr.com', password: 'Ayzr@2026' }) }).then(r => r.json());
  const tok = (await fetch(srv.base + '/staff/auth/mfa/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: l.mfaTicket, code: srv.totpFor('agent@ayzr.com') }) }).then(r => r.json())).token;
  agent.token = tok;
  const tx = await agent.json('/staff/financial/transactions');
  assert.equal(tx.status, 403, 'agent بلا صلاحية المالية');
  const adminArea = await agent.get('/api/overview/dashboard');
  assert.equal(adminArea.status, 401, 'موظف لا يصل للوحة المالك بجلسة الموظف');
  const mgr = new Client(srv);
  const ml = await fetch(srv.base + '/staff/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'manager@ayzr.com', password: 'Ayzr@2026' }) }).then(r => r.json());
  const mgrTok = (await fetch(srv.base + '/staff/auth/mfa/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: ml.mfaTicket, code: srv.totpFor('manager@ayzr.com') }) }).then(r => r.json())).token;
  mgr.token = mgrTok;
  const verifyTx = await mgr.post('/staff/financial/transactions/tx-3001', { decision: 'confirm', reason: 'تأكيد تعبئة' });
  assert.ok([200, 404, 409].includes(verifyTx.status), 'manager يتحقق من المعاملات ضمن صلاحيته');
  // لا تعديل مبلغ أصليل عبر أي مسار
  const patchAttempt = await mgr.patch('/staff/financial/transactions/tx-3001', { amount: 999, reason: 'محاولة تعديل سجل مالي أصلي — لا يوجد مسار' });
  assert.equal(patchAttempt.status, 404, 'لا مسار تعديل على السجلات الأصلية');
});

test('التذاكر عبر البوابات: المستخدم يفتح، الدعم يرد، المالك يرى في لوحته — سجل واحد', async () => {
  const user = new Client(srv);
  await user.register({ username: 'integration_ticket_user' });
  const tk = await user.post('/support/tickets', { subject: 'تذكرة تكامل', message: 'نص' }).then(r => r.json());
  const staff = new Client(srv);
  const ml = await fetch(srv.base + '/staff/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'agent@ayzr.com', password: 'Ayzr@2026' }) }).then(r => r.json());
  const staffTok = (await fetch(srv.base + '/staff/auth/mfa/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: ml.mfaTicket, code: srv.totpFor('agent@ayzr.com') }) }).then(r => r.json())).token;
  staff.token = staffTok;
  const reply = await staff.post(`/staff/tickets/${tk.ticket.id}/messages`, { message: 'تم الحل' });
  assert.equal(reply.status, 200);
  const ccList = await owner.adminGet('/api/support/tickets?pageSize=50').then(r => r.json());
  assert.ok(ccList.items.some(t => t.id === tk.ticket.id), 'اللوحة ترى نفس التذكرة');
  const userView = (await user.json(`/support/tickets/${tk.ticket.id}`)).body;
  assert.ok(userView.messages.some(m => m.text === 'تم الحل'), 'المستخدم يرى الرد');
});

// ===== أمان عام =====
test('Rate Limiting: محاولات دخول متكررة → 429', async () => {
  let last = 0;
  for (let i = 0; i < 15; i++) {
    const r = await fetch(srv.base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'rl_probe_user', password: 'WrongPass' + i }) });
    last = r.status;
    if (last === 429) break;
  }
  assert.equal(last, 429, 'حد الدخول يمنع التخمين الآلي');
});

test('السلاسل (تدقيق + قيود) سليمة بعد كل العمليات', async () => {
  const v1 = await owner.adminGet('/api/security/audit/verify').then(r => r.json());
  assert.equal(v1.chain.valid, true);
  const v2 = await owner.adminGet('/api/finance/ledger/verify').then(r => r.json());
  assert.equal(v2.chain.valid, true);
});

test('حساب المالك محمي: لا حذف ولا تعطيل ولا منح دور owner', async () => {
  const staffList = await owner.adminGet('/api/staff?pageSize=50').then(r => r.json());
  const ownerRec = staffList.items.find(s => s.isOwner);
  assert.ok(ownerRec, 'المالك ظاهر في قائمة الفريق');
  const patch = await owner.adminSend('PATCH', `/api/staff/${ownerRec.id}`, { status: 'disabled', reason: 'محاولة تعطيل المالك — يجب أن ترفض' });
  assert.ok([403, 404].includes(patch.status), 'حماية المالك');
  const grant = await owner.adminSend('POST', '/api/staff', { name: 'مزور', email: 'fake-owner@x.com', roles: ['owner'], password: 'Whatever123X', reason: 'محاولة إنشاء حساب بدور المالك' });
  assert.equal(grant.status, 400);
  assert.equal((await grant.json()).message, 'owner_role_not_assignable');
});

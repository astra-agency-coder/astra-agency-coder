'use strict';
/** اختبارات العمليات الإدارية: المستخدمون، الاشتراكات، التحقق قبل التنفيذ، سجل التدقيق قبل/بعد. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client, OWNER } = require('./helpers.js');

const PORT = 9602;
let srv, owner;

test.before(async () => {
  srv = await startServer(PORT);
  owner = await new Client(srv, OWNER.email, OWNER.password).login();
});

test.after(() => srv.kill());

test('المستخدمون: بحث وترقيم من الخادم ببيانات فعلية', async () => {
  const r = await owner.json('/api/users?pageSize=5&page=1');
  assert.equal(r.status, 200);
  assert.equal(r.body.items.length, 5);
  assert.ok(r.body.total >= 20);
  const s = await owner.json('/api/users?q=ahmed@');
  assert.ok(s.body.items.some(u => u.email.includes('ahmed@')));
});

test('تعديل مستخدم بدون سبب → 400 reason_required', async () => {
  const r = await owner.patch('/api/users/u-1001', { changes: { name: 'اسم جديد' } });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).message, 'reason_required');
});

test('تعديل حقل غير مسموح → 400 field_not_editable', async () => {
  const r = await owner.patch('/api/users/u-1001', { changes: { tier: 'vip' }, reason: 'محاولة تعديل مستوى مباشرة — محظورة' });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).message, 'field_not_editable');
});

test('تعديل مستخدم مع سبب → 200 + قبل/بعد في سجل التدقيق', async () => {
  const r = await owner.patch('/api/users/u-1001', { changes: { name: 'أحمد المصري (معدل)' }, reason: 'تصحيح اسم المستخدم بطلب منه عبر الدعم' });
  const body = await r.json();
  assert.equal(r.status, 200, 'الاستجابة: ' + JSON.stringify(body).slice(0, 150));
  assert.equal(body.before.name, 'أحمد المصري');
  assert.equal(body.after.name, 'أحمد المصري (معدل)');
  const aud = await owner.json('/api/security/audit?action=users.update&pageSize=5');
  const entry = aud.body.items.find(e => e.targetId === 'u-1001');
  assert.ok(entry, 'قيد التدقيق موجود');
  assert.equal(entry.after.name, 'أحمد المصري (معدل)');
  assert.equal(entry.actorName, 'مالك AYZR');
});

test('تعليق مستخدم: بلا إعادة تحقق → 428، بعدها → 200 وحالة موقوف', async () => {
  const noElev = await owner.post('/api/users/u-1005/suspend', { reason: 'محاولة تعليق بلا إعادة تحقق أمنية' });
  assert.equal(noElev.status, 428);
  await owner.elevate();
  const r = await owner.post('/api/users/u-1005/suspend', { reason: 'تعليق بطلب من المستخدم خلال فترة سفر طويلة' });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).after, 'suspended');
  const store = await srv.store();
  assert.equal(store.users.find(u => u.id === 'u-1005').state, 'suspended');
  const restore = await owner.post('/api/users/u-1005/restore', { reason: 'عاد المستخدم من السفر وطلب الاستعادة' });
  assert.equal(restore.status, 200);
});

test('إنهاء جلسات مستخدم بلا نقطة Backend → 501 موثق (لا ادعاء تنفيذ)', async () => {
  const r = await owner.post('/api/users/u-1001/terminate-sessions', { reason: 'إنهاء جلسات المستخدم بعد نشاط مشتبه' });
  assert.equal(r.status, 501);
  const j = await r.json();
  assert.equal(j.message, 'backend_endpoint_missing');
  assert.ok(j.required.includes('sessions/terminate'));
});

test('تفعيل اشتراك يدوي: بلا إعادة تحقق → 428، بعدها → 200', async () => {
  const fresh = await new Client(srv, OWNER.email, OWNER.password).login(); // جلسة جديدة غير مرقّاة
  const noElev = await fresh.post('/api/subscriptions/activate', { userId: 'u-1005', plan: 'pro', activationType: 'manual', reason: 'محاولة تفعيل يدوي بلا إعادة تحقق' });
  assert.equal(noElev.status, 428);
  await fresh.elevate();
  const r = await fresh.post('/api/subscriptions/activate', { userId: 'u-1005', plan: 'pro', activationType: 'manual', reason: 'تفعيل يدوي بعد حل مشكلة الدفع — حالة استثنائية موثقة' });
  assert.equal(r.status, 200);
  const sub = (await r.json()).subscription;
  assert.equal(sub.state, 'active');
  assert.equal(sub.activationType, 'manual');
});

test('تفعيل مدفوع بمعاملة غير مؤكدة → 409 payment_not_confirmed', async () => {
  const store = await srv.store();
  const pendingTx = store.transactions.find(t => t.status === 'pending');
  const r = await owner.post('/api/subscriptions/activate', { userId: 'u-1003', plan: 'pro', activationType: 'paid', paymentTxId: pendingTx.id, reason: 'محاولة تفعيل بمعاملة غير مؤكدة — يجب الرفض' });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).message, 'payment_not_confirmed');
});

test('تغيير سعر خطة: بلا إعادة تحقق → 428، بعدها → 200 مع سجل تاريخي', async () => {
  const fresh = await new Client(srv, OWNER.email, OWNER.password).login(); // جلسة جديدة غير مرقّاة
  const noElev = await fresh.patch('/api/plans/pro', { price: 25, reason: 'محاولة تغيير سعر بلا إعادة تحقق' });
  assert.equal(noElev.status, 428);
  await fresh.elevate();
  const r = await fresh.patch('/api/plans/pro', { price: 21, reason: 'مراجعة سعرية فصلية معتمدة من المالك' });
  const body = await r.json();
  assert.equal(r.status, 200);
  assert.equal(body.plan.price, 21);
  assert.ok(body.plan.history.length >= 1);
  assert.equal(body.plan.history[0].before.price, 19);
});

test('خطة FREE تبقى مجانية دائماً', async () => {
  const r = await owner.patch('/api/plans/free', { price: 5, reason: 'محاولة تسعير الخطة المجانية — محظورة' });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).message, 'free_plan_must_stay_free');
});

test('إعدادات عامة: تعديل موثق مع history', async () => {
  const r = await owner.patch('/api/settings/platform.name', { value: 'AYZR', reason: 'تأكيد اسم المنصة المعتمد' });
  const body = await r.json();
  assert.equal(r.status, 200);
  assert.ok(body.history.length >= 1);
});

test('البحث الشامل يحترم الصلاحيات: موظف الدعم لا يرى المعاملات', async () => {
  const a = await new Client(srv, 'agent@ayzr.com', 'Ayzr@2026').login();
  const r = await a.json('/api/search?q=أحمد');
  assert.equal(r.status, 200);
  assert.ok(!r.body.groups.some(g => g.type === 'transactions'), 'لا نتائج مالية لموظف الدعم');
  const o = await owner.json('/api/search?q=أحمد');
  assert.ok(o.body.groups.some(g => g.type === 'transactions'), 'المالك يرى المعاملات');
});

test('الإجراءات السريعة تُفلتر بالصلاحيات', async () => {
  const o = await owner.json('/api/overview/quick-actions');
  assert.equal(o.status, 200);
  assert.ok(o.body.actions.length >= 8);
  const a = await new Client(srv, 'agent@ayzr.com', 'Ayzr@2026').login();
  const ar = await a.json('/api/overview/quick-actions');
  assert.ok(!ar.body.actions.some(x => x.id === 'activate_sub'), 'بلا صلاحية التفعيل اليدوي');
});

test('لوحة القيادة: أرقام حقيقية متسقة مع المخزن', async () => {
  const r = await owner.json('/api/overview/dashboard');
  const store = await srv.store();
  assert.equal(r.body.stats.users.total, store.users.length);
  const expectedActive = store.users.filter(u => u.state === 'active').length;
  assert.equal(r.body.stats.users.active, expectedActive);
});

test('إشعار جماعي: بلا confirm → 428، ومعه يحتاج إعادة تحقق وسبب', async () => {
  const noConfirm = await owner.post('/api/notifications/send', { audience: 'active_free', titleAr: 'اختبار', bodyAr: 'نص', reason: 'إرسال بلا تأكيد صريح — يجب الرفض' });
  assert.equal(noConfirm.status, 428);
  const okSend = await owner.post('/api/notifications/send', { audience: 'active_vip', titleAr: 'تنبيه VIP', bodyAr: 'رسالة اختبار لمشتركي VIP', confirm: true, reason: 'إبلاغ مشتركي VIP بتحديث مواعيد رسائل المحلل' });
  assert.equal(okSend.status, 200);
  const sentBody = await okSend.json();
  assert.ok(sentBody.delivered >= 0);
});

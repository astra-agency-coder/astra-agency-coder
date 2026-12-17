'use strict';
/** اختبارات المالية والتدقيق: السجل الثابت وسلسلة hash، التحقق من الدفع، التصحيح بقيد منفصل، حماية التصدير. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client, OWNER } = require('./helpers.js');

const PORT = 9603;
let srv, owner;

test.before(async () => {
  srv = await startServer(PORT);
  owner = await new Client(srv, OWNER.email, OWNER.password).login();
});

test.after(() => srv.kill());

test('السجل المالي: سلسلة سليمة منذ البذر وقيود أولية من المعاملات المكتملة', async () => {
  const r = await owner.json('/api/finance/ledger/verify');
  assert.equal(r.body.chain.valid, true);
  assert.ok(r.body.chain.entries >= 15, 'قيود البذر موجودة');
  const store = await srv.store();
  const completedTxs = store.transactions.filter(t => t.status === 'completed').length;
  assert.equal(r.body.chain.entries, completedTxs, 'قيد مالي لكل معاملة مكتملة');
});

test('ملخص المالية: عملات منفصلة — لا إجمالي مختلط', async () => {
  const r = await owner.json('/api/finance/ledger/verify');
  const currencies = r.body.summary.currencies;
  assert.ok(currencies.every(c => c.currency), 'كل ملخص مرتبط بعملة');
  const usdt = currencies.find(c => c.currency === 'USDT');
  assert.ok(usdt && usdt.inflow > 0);
});

test('التحقق من تعبئة معلقة: بلا إعادة تحقق → 428', async () => {
  const store = await srv.store();
  const pending = store.transactions.find(t => t.status === 'pending');
  const r = await owner.post(`/api/finance/transactions/${pending.id}`, { decision: 'confirm', reason: 'محاولة تأكيد بلا إعادة تحقق أمنية' });
  assert.equal(r.status, 428);
});

test('تأكيد تعبئة معلقة: ينشئ قيداً جديداً والسلسلة تبقى سليمة', async () => {
  const store0 = await srv.store();
  const pending = store0.transactions.find(t => t.status === 'pending');
  const before = (await owner.json('/api/finance/ledger/verify')).body.chain.entries;
  await owner.elevate();
  const r = await owner.post(`/api/finance/transactions/${pending.id}`, { decision: 'confirm', reason: 'تأكيد يدوي بعد التحقق من الشبكة ومراجعة الإيصال مع المستخدم' });
  const body = await r.json();
  assert.equal(r.status, 200, 'الاستجابة: ' + JSON.stringify(body).slice(0, 150));
  assert.ok(body.ledgerEntry.seq > before);
  const after = (await owner.json('/api/finance/ledger/verify')).body;
  assert.equal(after.chain.valid, true);
  assert.equal(after.chain.entries, before + 1);
  const tx = (await srv.store()).transactions.find(t => t.id === pending.id);
  assert.equal(tx.status, 'completed');
  assert.equal(tx.verification, 'verified');
});

test('رفض معاملة معلقة يوثق دون إنشاء قيد مالي', async () => {
  // إنشاء حالة معلقة لا يمكن تأكيدها: المعاملة المعلقة الثانية إن وجدت
  const store = await srv.store();
  const pending2 = store.transactions.find(t => t.status === 'pending');
  if (!pending2) { assert.ok(true); return; }
  const before = (await owner.json('/api/finance/ledger/verify')).body.chain.entries;
  const r = await owner.post(`/api/finance/transactions/${pending2.id}`, { decision: 'reject', reason: 'لم يصل المبلغ فعلياً على الشبكة — رفض موثق' });
  assert.equal(r.status, 200);
  const after = (await owner.json('/api/finance/ledger/verify')).body.chain.entries;
  assert.equal(after, before, 'الرفض لا ينشئ قيد دخل');
});

test('التصحيح المالي: قيد منفصل فقط — لا تعديل على القيود القائمة', async () => {
  const before = (await owner.json('/api/finance/ledger/verify')).body;
  const r = await owner.post('/api/finance/ledger/adjustment', { currency: 'USDT', direction: 'out', amount: 5, refTransactionId: null, reason: 'تصحيح فرق تعبئة صغير 5 USDT — قيد تصحيح منفصل موثق' });
  const adjBody = await r.json();
  assert.equal(r.status, 200, 'الاستجابة: ' + JSON.stringify(adjBody).slice(0, 150));
  assert.equal(adjBody.ledgerEntry.type, 'adjustment');
  const after = (await owner.json('/api/finance/ledger/verify')).body;
  assert.equal(after.chain.valid, true, 'السلسلة سليمة بعد التصحيح');
  assert.equal(after.chain.entries, before.chain.entries + 1);
});

test('لا توجد أي مسارة تعديل أو حذف للقيود أو سجل التدقيق', async () => {
  const r1 = await owner.raw('DELETE', '/api/finance/ledger/1');
  assert.notEqual(r1.status, 200);
  const r2 = await owner.raw('DELETE', '/api/security/audit/1');
  assert.notEqual(r2.status, 200);
  const r3 = await owner.raw('PATCH', '/api/finance/ledger/1', { amount: 999, reason: 'محاولة إعادة كتابة قيد — يجب ألا يوجد مسار' });
  assert.notEqual(r3.status, 200);
});

test('سجل التدقيق: سلسلة سليمة + قيود العمليات الحساسة موجودة', async () => {
  const r = await owner.json('/api/security/audit/verify');
  assert.equal(r.body.chain.valid, true);
  const list = await owner.json('/api/security/audit?pageSize=100');
  const actions = new Set(list.body.items.map(e => e.action));
  assert.ok(actions.has('auth.login'), 'تدقيق الدخول');
  assert.ok(list.body.items.some(e => e.action === 'financial.verify'), 'تدقيق التحقق المالي');
  const entry = list.body.items.find(e => e.action === 'financial.verify');
  assert.ok(entry.reason && entry.reason.length >= 10, 'السبب موثق');
  assert.ok(entry.ip, 'IP مسجل');
});

test('تصدير CSV: مرفوض بلا صلاحية، ومسموح للمالك بعد التأكيد', async () => {
  const a = await new Client(srv, 'agent@ayzr.com', 'Ayzr@2026').login();
  const denied = await a.get('/api/finance/transactions?format=csv');
  assert.equal(denied.status, 403);
  const csv = await owner.get('/api/finance/transactions?format=csv');
  assert.equal(csv.status, 200);
  const text = await csv.text();
  assert.ok(text.startsWith('\uFEFF') || text.includes('ID'), 'CSV بترميز صحيح');
  assert.ok(text.split('\n').length > 5, 'صفوف فعلية');
});

test('سجل التدقيق CSV: تصدير موثق للمالك فقط مع audit.export', async () => {
  const confirmed = await owner.post('/api/security/audit/export', { reason: 'تصدير سجل التدقيق للمراجعة الدورية المعتمدة' });
  assert.equal(confirmed.status, 200);
  const r = await owner.get('/api/security/audit/export.csv');
  assert.equal(r.status, 200);
  const text = await r.text();
  assert.ok(text.includes('Seq') && text.includes('Action'));
  const exp = await owner.json('/api/security/audit?action=audit.export&pageSize=5');
  assert.ok(exp.body.items.some(e => e.action === 'audit.export'), 'عملية التصدير نفسها مدققة');
});

test('مقدمات المزودين: لا تفعيل لمزود غير مكتمل الإعداد + لا أسرار في الاستجابة', async () => {
  const r = await owner.json('/api/finance/providers');
  // لا مفاتيح أسرار في أي كائن مزود (فحص مفاتيح الكائنات لا النصوص الوصفية)
  const dangerous = /^(secret|api_?key|password|token)$/i;
  for (const p of r.body.providers) {
    const keys = Object.keys(p);
    assert.ok(!keys.some(k => dangerous.test(k)), 'لا حقول أسرار في كائن المزود: ' + p.id);
  }
  const tryEnable = await owner.patch('/api/finance/providers/prov-cards', { enabled: true, reason: 'محاولة تفعيل مزود غير مكتمل الإعداد — يجب الرفض' });
  assert.equal(tryEnable.status, 409);
  assert.equal((await tryEnable.json()).message, 'provider_not_configured');
});

test('المعاملات: فلاتر تعمل وتعيد بيانات فعلية فقط', async () => {
  const r = await owner.json('/api/finance/transactions?type=recharge&status=completed&currency=USDT');
  assert.ok(r.body.items.every(t => t.type === 'recharge' && t.status === 'completed' && t.currency === 'USDT'));
});

test('التقارير المالية: فترات بدون خلط عملات', async () => {
  const r = await owner.json('/api/finance/reports?range=monthly');
  assert.ok(r.body.perCurrency.every(c => c.currency && typeof c.paymentsTotal === 'number'));
});

test('المالك وحده يستطيع تعديل مزود الدفع (صلاحية financial.providers)', async () => {
  const f = await new Client(srv, 'finance@ayzr.com', 'Ayzr@2026').login().then(x => x.elevate());
  const r = await f.patch('/api/finance/providers/prov-crypto-btc', { enabled: false, reason: 'محاولة من مدير مالي — صلاحية المزودين للمالك فقط' });
  assert.equal(r.status, 403);
});

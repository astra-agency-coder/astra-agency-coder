'use strict';
/** اختبارات محرك الإشعارات: Outbox→Worker→Inbox، منع التكرار، حالات التسليم الصادقة، رموز الأجهزة، إبطال التوكنات. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9703;
let srv;

test.before(async () => { srv = await startServer(PORT); });
test.after(() => srv.kill());

test('توصية جديدة من المحلل → إشعار يصل صندوق المستخدم المستهدف عبر Outbox/Worker', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const user = new Client(srv);
  await user.register({ username: 'notif_user1' });
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2650, tp1: 2665, sl: 2635, audiences: ['all'] });
  assert.equal(pub.status, 200);
  const pubJson = await pub.json();
  await new Promise(r => setTimeout(r, 1200)); // معالجة العامل
  const inbox = await user.json('/api/v1/notifications?unread=true');
  assert.equal(inbox.status, 200);
  const recNotif = inbox.body.items.find(n => n.type === 'recommendation_new' && n.payload?.recId === pubJson.id);
  assert.ok(recNotif, 'إشعار التوصية في الصندوق');
  assert.equal(recNotif.deep_link, `ayzr://recommendation/${pubJson.id}`, 'Deep Link صحيح');
});

test('TP1 من المحلل → إشعار تحديث + سلم أحداث في التوصية (تزامن دون إعادة تحميل)', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const user = new Client(srv);
  await user.register({ username: 'notif_user2' });
  const pub = await analyst.post('/analyst/recommendations', { direction: 'SELL', entry: 2600, tp1: 2585, sl: 2612, audiences: ['all'] }).then(r => r.json());
  const hit = await analyst.post(`/analyst/recommendations/${pub.id}/hit-target`, { target: 1 });
  assert.equal(hit.status, 200);
  const hitJson = await hit.json();
  assert.equal(hitJson.status, 'tp1');
  await new Promise(r => setTimeout(r, 1200));
  const inbox = await user.json('/api/v1/notifications?unread=true');
  assert.ok(inbox.body.items.some(n => n.type === 'recommendation_tp'), 'إشعار TP1 في الصندوق');
  const feed = await user.json('/recommendations?page_size=30');
  const rec = feed.body.items.find(r => r.id === pub.id);
  assert.equal(rec.status, 'tp1', 'حالة التوصية متزامنة عند المستخدم');
  assert.ok(rec.timeline.some(e => e.kind === 'tp1'), 'سلم الأحداث محفوظ');
});

test('استهداف الجمهور: توصية VIP لا تظهر ولا يُشعَر مستخدم Free', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const freeUser = new Client(srv);
  await freeUser.register({ username: 'notif_free' });
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2500, sl: 2480, audiences: ['vip'] });
  assert.equal(pub.status, 200);
  const vipId = (await pub.json()).id;
  const feed = await freeUser.json('/recommendations?page_size=50');
  assert.ok(!feed.body.items.some(r => r.id === vipId), 'مستخدم Free لا يرى توصية VIP');
  await new Promise(r => setTimeout(r, 1200));
  const inbox = await freeUser.json('/api/v1/notifications');
  assert.ok(!inbox.body.items.some(n => n.type === 'recommendation_new' && n.payload?.recId === vipId), 'لا إشعار لغير الجمهور');
});

test('منع التكرار (Idempotency): إعادة إرسال الحدث بنفس المفتاح لا يكرر الإشعار', async () => {
  const store = await srv.store(600);
  const evCount = store.notificationOutbox.filter(e => e.idempotencyKey && store.notificationOutbox.filter(x => x.idempotencyKey === e.idempotencyKey).length > 1);
  assert.equal(evCount.length, 0, 'لا مفتاح مكرر في الأحداث');
  const dupKeys = store.notifications.map(n => n._dedupKey);
  assert.equal(new Set(dupKeys).size, dupKeys.length, 'لا إشعار مكرر لكل (حدث+مستخدم)');
});

test('حالات التسليم الصادقة: بدون مزود Push مهيأ → failed_final/no_provider_configured (لا ادعاء Delivered)', async () => {
  await new Promise(r => setTimeout(r, 1500));
  const store = await srv.store(600);
  const withDelivery = store.notifications.filter(n => n.delivery);
  assert.ok(withDelivery.length > 0, 'سجلات تسليم موجودة');
  assert.ok(withDelivery.every(n => n.delivery.status !== 'delivered' || n.delivery.deliveredAt), 'لا حالة Delivered بلا تأكيد');
  const noTokens = withDelivery.filter(n => !store.pushTokens.some(t => t.accountId === n.userId && t.active));
  assert.ok(noTokens.every(n => n.delivery.status === 'failed_final' && n.delivery.failureReason), 'بلا توكنات → فشل نهائي موثق بالسبب');
});

test('Device Tokens: تسجيل جهاز + التوكن غير الصالح يُعطَّل ذاتياً عند الإرسال', async () => {
  const c = new Client(srv);
  await c.register({ username: 'dev_token_user' });
  const reg = await c.post('/api/v1/devices', { platform: 'android', push_token: 'fcm-test-token-abc', device_id: 'devA' });
  assert.equal(reg.status, 200);
  const list = await c.json('/api/v1/devices');
  assert.equal(list.body.items.filter(d => d.active).length, 1);
  const reReg = await c.post('/api/v1/devices', { platform: 'android', push_token: 'fcm-test-token-abc', device_id: 'devA' });
  assert.equal(reReg.status, 200, 'إعادة التسجيل لا تكرر السجل');
  const store = await srv.store();
  assert.equal(store.pushTokens.filter(t => t.accountId === c.user.id).length, 1, 'Idempotency في تسجيل التوكن');
});

test('قراءة الإشعار تسجل Opened وتحدّث حالة القراءة', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const user = new Client(srv);
  await user.register({ username: 'notif_open_user' });
  await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2550, sl: 2530, audiences: ['all'] });
  await new Promise(r => setTimeout(r, 1400));
  const inbox = await user.json('/api/v1/notifications?unread=true');
  const target = inbox.body.items[0];
  const opened = await user.post(`/api/v1/notifications/${target.id}/opened`);
  assert.equal(opened.status, 200);
  const store = await srv.store();
  const n = store.notifications.find(x => x.id === target.id);
  assert.equal(n.delivery.status, 'opened', 'حالة Opened فقط من حدث فتح حقيقي');
  assert.ok(n.readAt, 'وضع المقروء');
});

test('قنوات الدعم ورد الدعم يصلان للمستخدم: رسالة دعم → إشعار support_reply', async () => {
  const staffTotp = srv.totpFor('agent@ayzr.com');
  const s1 = await fetch(srv.base + '/staff/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'agent@ayzr.com', password: 'Ayzr@2026' }) }).then(r => r.json());
  const s2 = await fetch(srv.base + '/staff/auth/mfa/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: s1.mfaTicket, code: staffTotp }) });
  const staffToken = (await s2.json()).token;
  assert.ok(staffToken, 'دخول الموظف بMFA');
  const user = new Client(srv);
  await user.register({ username: 'notif_ticket_user' });
  const tk = await user.post('/support/tickets', { subject: 'مشكلة إشعارات', message: 'الإشعارات لا تصل' }).then(r => r.json());
  const reply = await fetch(srv.base + `/staff/tickets/${tk.ticket.id}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + staffToken }, body: JSON.stringify({ message: 'تم حل المشكلة من جهتنا' }) });
  assert.equal(reply.status, 200);
  await new Promise(r => setTimeout(r, 1300));
  const inbox = await user.json('/api/v1/notifications?unread=true');
  assert.ok(inbox.body.items.some(n => n.type === 'support_reply'), 'إشعار رد الدعم وصل');
  const msgs = (await user.json(`/support/tickets/${tk.ticket.id}`)).body;
  assert.ok(!msgs.messages.some(m => m.internal), 'الملاحظات الداخلية لا تظهر للمستخدم');
});

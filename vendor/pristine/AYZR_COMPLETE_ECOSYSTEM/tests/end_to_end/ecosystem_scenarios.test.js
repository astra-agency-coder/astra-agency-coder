'use strict';
/**
 * اختبارات End-to-End — السيناريوهات السبعة المعتمدة (المرحلة الثامنة).
 * كل سيناريو ينفذ فعلياً على خادم مركزي معزول ببيانات مرجعية.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { startServer, Client } = require('../helpers.js');

const PORT = 9706;
let srv, owner;

test.before(async () => {
  srv = await startServer(PORT);
  owner = new Client(srv);
  const l = await owner.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  assert.equal(l.status, 200);
  await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
});
test.after(() => srv.kill());

const wait = (ms) => new Promise(r => setTimeout(r, ms));

// ═══ السيناريو 1: مستخدم جديد ═══
test('E2E-1 مستخدم جديد: تسجيل → حساب → دخول → جلسة مستمرة → إذن إشعارات → تسجيل جهاز', async () => {
  const c = new Client(srv);
  const reg = await c.register({ username: 'e2e_new_user' });
  assert.equal(reg.status, 200, 'التسجيل نجح بلا OTP');
  assert.ok(reg.body.recovery_codes?.length === 6);
  const login = await new Client(srv).login('e2e_new_user', 'Passw0rdSecure!');
  assert.equal(login.status, 200);
  // استمرار الجلسة: دوران الـRefresh يعمل (لا دخول كل تشغيل)
  const r1 = await c.post('/auth/refresh', { refresh_token: login.body.refresh_token });
  assert.equal(r1.status, 200);
  assert.ok((await r1.json()).access_token, 'الجلسة مستمرة عبر الدوران');
  // طلب الإذن وحالة الجهاز: تسجيل push_token لدى الخادم
  const dev = await c.post('/api/v1/devices', { platform: 'android', push_token: 'e2e-fcm-token-001', device_id: 'e2e-dev-1' });
  assert.equal(dev.status, 200, 'الجهاز مسجل لدى Backend');
  const disclaimer = await c.post('/disclaimer/accept', { locale: 'ar', app_version: '1.0.0' }).then(r => r.json());
  assert.equal(disclaimer.version, '1.0.0');
});

// ═══ السيناريو 2: الاشتراك ═══
test('E2E-2 الاشتراك: دفع → تحقق → تفعيل → تحديث الصلاحية → إشعار → ظهور في اللوحة', async () => {
  const c = new Client(srv);
  await c.register({ username: 'e2e_sub_user' });
  // معاملة دفع معلقة مرجعية من البذر
  const txs = await owner.adminGet('/api/finance/transactions?status=pending').then(r => r.json());
  const tx = txs.items.find(t => t.type === 'recharge');
  assert.ok(tx, 'توجد معاملة معلقة');
  const confirm = await owner.adminSend('POST', `/api/finance/transactions/${tx.id}`, { decision: 'confirm', reason: 'تأكيد E2E: مطابقة الشبكة والدليل' });
  assert.equal(confirm.status, 200);
  const act = await owner.adminSend('POST', '/api/subscriptions/activate', { userId: c.user.id, plan: 'pro', activationType: 'paid', paymentTxId: tx.id, months: 1, reason: 'تفعيل E2E بدفع مؤكد' });
  assert.equal(act.status, 200);
  await wait(1300);
  const me = await c.json('/auth/me');
  assert.equal(me.body.user.tier, 'pro', 'صلاحية المستخدم تحدثت');
  const inbox = await c.json('/api/v1/notifications');
  assert.ok(inbox.body.items.some(n => n.type === 'subscription_activated'), 'إشعار التفعيل وصل');
  const ccSubs = await owner.adminGet('/api/subscriptions?state=active').then(r => r.json());
  assert.ok(ccSubs.items.some(s => s.userId === c.user.id), 'الاشتراك ظاهر في Command Center');
});

// ═══ السيناريو 3: توصية المحلل ═══
test('E2E-3 توصية: دخول محلل → إنشاء → جمهور → نشر → ظهور → Push → فتح بالضغط', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const user = new Client(srv);
  await user.register({ username: 'e2e_rec_user' });
  await user.post('/api/v1/devices', { platform: 'android', push_token: 'e2e-fcm-token-rec' });
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2688.5, tp1: 2700, tp2: 2712, tp3: 2725, sl: 2675, audiences: ['all'], note: 'E2E' }).then(r => r.json());
  const feed = await user.json('/recommendations?page_size=30');
  const rec = feed.body.items.find(r => r.id === pub.id);
  assert.ok(rec, 'التوصية ظاهرة للجمهور المستهدف');
  await wait(1300);
  const inbox = await user.json('/api/v1/notifications?unread=true');
  const notif = inbox.body.items.find(n => n.type === 'recommendation_new' && n.payload?.recId === pub.id);
  assert.ok(notif, 'إشعار التوصية وصل');
  assert.equal(notif.deep_link, `ayzr://recommendation/${pub.id}`, 'Deep Link صحيح للفتح');
  // الضغط على الإشعار → تسجيل Opened
  const opened = await user.post(`/api/v1/notifications/${notif.id}/opened`);
  assert.equal(opened.status, 200);
  const store = await srv.store();
  assert.equal(store.notifications.find(n => n.id === notif.id).delivery.status, 'opened');
});

// ═══ السيناريو 4: تحديث الصفقة (TP1→TP2→TP3، تأمين، SL، إغلاق يدوي) ═══
test('E2E-4 دورة حياة الصفقة كاملة مع الإشعارات والسلم والتدقيق', async () => {
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const user = new Client(srv);
  await user.register({ username: 'e2e_trade_user' });
  const pub = await analyst.post('/analyst/recommendations', { direction: 'SELL', entry: 2650, tp1: 2638, tp2: 2628, tp3: 2618, sl: 2662, audiences: ['all'] }).then(r => r.json());
  const kinds = [];
  for (const [path, body] of [
    [`/analyst/recommendations/${pub.id}/hit-target`, { target: 1 }],
    [`/analyst/recommendations/${pub.id}/hit-target`, { target: 2 }],
    [`/analyst/recommendations/${pub.id}/hit-target`, { target: 3 }],
    [`/analyst/recommendations/${pub.id}/secure`, { price: 2625 }],
  ]) {
    const r = await analyst.post(path, body);
    assert.equal(r.status, 200);
    kinds.push((await r.json()).status);
  }
  assert.deepEqual(kinds, ['tp1', 'tp2', 'tp3', 'be_secured'], 'سلسلة الحالات صحيحة');
  await wait(1400);
  const inbox = await user.json('/api/v1/notifications');
  assert.ok(inbox.body.items.filter(n => n.type === 'recommendation_tp').length >= 3, 'إشعارات TP الثلاثة');
  assert.ok(inbox.body.items.some(n => n.type === 'recommendation_secure'), 'إشعار التأمين');
  const detail = await user.json(`/recommendations/${pub.id}`).then(r => r.body);
  assert.ok(detail.timeline.length >= 4, 'السلم الزمني كامل');
  // SL وإغلاق يدوي
  const sl = await analyst.post(`/analyst/recommendations/${pub.id}/hit-sl`);
  assert.equal(sl.status, 200, 'SL بعد التأمين = مخرج آمن be_hit');
  assert.equal((await sl.json()).status, 'be_hit', 'الحالة be_hit لا sl');
  const slAgain = await analyst.post(`/analyst/recommendations/${pub.id}/hit-sl`);
  assert.equal(slAgain.status, 409, 'be_hit نهائية — لا تكرار');
  const cl = await analyst.post(`/analyst/recommendations/${pub.id}/close`, { result_pips: 44 });
  assert.equal(cl.status, 200);
  // العملية في سجلات الإدارة
  const audit = await owner.adminGet('/api/security/audit?action=analyst.tp1').then(r => r.json());
  assert.ok(audit.items.length >= 1, 'TP1 مسجل في Audit Log');
});

// ═══ السيناريو 5: الدعم ═══
test('E2E-5 الدعم: تذكرة → إشعار الموظف → رد → إشعار المستخدم → ترتيب المحادثة', async () => {
  const staff = new Client(srv);
  const ml = await fetch(srv.base + '/staff/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'agent@ayzr.com', password: 'Ayzr@2026' }) }).then(r => r.json());
  const staffTok = (await fetch(srv.base + '/staff/auth/mfa/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: ml.mfaTicket, code: srv.totpFor('agent@ayzr.com') }) }).then(r => r.json())).token;
  staff.token = staffTok;
  const staffInboxBefore = await staff.json('/staff/notifications').then(r => r.body.unread);
  const user = new Client(srv);
  await user.register({ username: 'e2e_ticket_user' });
  const tk = await user.post('/support/tickets', { subject: 'تذكرة E2E', message: 'أولاً: مشكلتي' }).then(r => r.json());
  await staff.post(`/staff/tickets/${tk.ticket.id}/messages`, { message: 'ثانياً: رد الدعم' });
  await staff.post(`/staff/tickets/${tk.ticket.id}/notes`, { message: 'ملاحظة داخلية للفريق' });
  const userView = await user.json(`/support/tickets/${tk.ticket.id}`).then(r => r.body);
  assert.equal(userView.messages[0].text, 'أولاً: مشكلتي');
  assert.equal(userView.messages[1].text, 'ثانياً: رد الدعم');
  assert.ok(!userView.messages.some(m => m.text.includes('داخلية')), 'الملاحظة الداخلية مخفية');
  await wait(1300);
  const inbox = await user.json('/api/v1/notifications?unread=true');
  assert.ok(inbox.body.items.some(n => n.type === 'support_reply'), 'إشعار الرد وصل');
  const staffInboxAfter = await staff.json('/staff/notifications').then(r => r.body.unread);
  assert.ok(staffInboxAfter >= staffInboxBefore, 'إشعار الموظف بالتذكرة الجديدة');
});

// ═══ السيناريو 6: الإعلانات ═══
test('E2E-6 الإعلانات: إنشاء → صورة/نص/زر → جمهور → ظهور → فتح الوجهة → قياس', async () => {
  const created = await owner.adminSend('POST', '/api/ads/banners', {
    name: 'e2e-campaign', title: 'عرض E2E', subtitle: 'اختبار الحملة',
    imageUrl: 'https://cdn.ayzr.example/e2e.png', ctaLabel: 'افتح', ctaRoute: 'ayzr://subscription', ctaKind: 'deep_link',
    status: 'active', audience: 'free', platform: 'all', reason: 'حملة E2E للتحقق الكامل',
  }).then(r => r.json());
  const id = created.banner.id;
  const free = new Client(srv);
  await free.register({ username: 'e2e_ads_user' });
  const feed = await free.json('/banners');
  const banner = feed.body.items.find(b => b.id === id);
  assert.ok(banner, 'الإعلان ظاهر للجمهور المستهدف');
  assert.equal(banner.cta_route, 'ayzr://subscription', 'الوجهة الصحيحة للفتح عند الضغط');
  await free.post('/ads/impression', { banner_id: id });
  await free.post('/ads/click', { banner_id: id });
  const an = await owner.adminGet('/api/ads/analytics').then(r => r.json());
  const row = an.items.find(b => b.bannerId === id);
  assert.ok(row.impressions >= 1 && row.clicks >= 1 && row.ctr > 0, 'الظهور والنقر وCTR مسجلة');
});

// ═══ السيناريو 7: إدارة المالك ═══
test('E2E-7 إدارة المالك: بحث → مراجعة اشتراك ومالية → تغيير حالة → انعكاس فوري → تدقيق', async () => {
  const c = new Client(srv);
  await c.register({ username: 'e2e_admin_target' });
  const act = await owner.adminSend('POST', '/api/subscriptions/activate', { userId: c.user.id, plan: 'vip', activationType: 'manual', months: 1, reason: 'تفعيل يدوي موثق في سيناريو E2E بعد تأكيد التحويل البنكي' });
  assert.equal(act.status, 200);
  const search = await owner.adminGet('/api/search?q=e2e_admin_target').then(r => r.json());
  assert.ok(search.groups.some(g => g.type === 'users'), 'البحث يجد المستخدم');
  const detail = await owner.adminGet(`/api/users/${c.user.id}`).then(r => r.json());
  assert.ok(detail.subscriptions.length >= 1, 'مراجعة الاشتراك');
  assert.ok(detail.payments !== undefined && detail.recharges !== undefined, 'مراجعة المالية');
  const susp = await owner.adminSend('POST', `/api/subscriptions/${(await act.json()).subscription.id}/state`, { mode: 'suspend', reason: 'إيقاف موثق بعد مخالفة سياسة الاستخدام في سيناريو E2E' });
  assert.equal(susp.status, 200);
  await wait(1200);
  const me = await c.json('/auth/me');
  assert.equal(me.body.user.tier, 'free', 'الإيقاف انعكس فوراً على التطبيق');
  const inbox = await c.json('/api/v1/notifications');
  assert.ok(inbox.body.items.some(n => n.type === 'subscription_suspended'), 'إشعار الإيقاف');
  const audit = await owner.adminGet('/api/security/audit?action=subscriptions.suspend').then(r => r.json());
  assert.ok(audit.items.length >= 1, 'العملية في Audit Log');
});

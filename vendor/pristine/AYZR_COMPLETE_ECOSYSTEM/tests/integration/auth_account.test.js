'use strict';
/** اختبارات AYZR Account: تسجيل بلا OTP، قواعد الاسم، الجلسات المستمرة والـRotation وكشف الإعادة، الأجهزة، تغيير كلمة المرور. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9701;
let srv;

test.before(async () => { srv = await startServer(PORT); });
test.after(() => srv.kill());

test('إنشاء حساب AYZR دون OTP: يصدر Access+Refresh وأكواد استرداد تُعرض مرة واحدة', async () => {
  const c = new Client(srv);
  const r = await c.register();
  assert.equal(r.status, 200);
  assert.ok(r.body.access_token && r.body.refresh_token, 'زوج الرموز صدر');
  assert.equal(r.body.recovery_codes.length, 6);
  assert.equal(r.body.user.email_verified, false, 'البريد غير موثق — بلا OTP بقرار المالك');
  assert.ok(r.body.notices.some(n => n.includes('لم يتم التحقق')), 'تنبيه عدم توثيق البريد ظاهر');
  const store = await srv.store();
  const acc = store.accounts.find(a => a.id === r.body.user.id);
  assert.ok(acc.passwordHash && acc.passwordSalt, 'كلمة المرور مخزنة hash+salt');
  assert.ok(!JSON.stringify(store).includes('Passw0rdSecure!'), 'لا كلمة مرور بنص واضح');
  const q = store.recoveryQuestions.filter(x => x.accountId === acc.id);
  assert.equal(q.length, 2, 'سؤالا استرداد محفوظان');
  assert.ok(!JSON.stringify(store.recoveryQuestions).includes('جدة'), 'الإجابات ليست بنص واضح');
});

test('قواعد اسم المستخدم: مكرر/محجوز/صيغة خاطئة ترفض من الخادم', async () => {
  const c = new Client(srv);
  const first = await c.register({ username: 'unique_name_a' });
  assert.equal(first.status, 200);
  const dup = await c.register({ username: 'unique_name_a', email: 'other1@x.com' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.message, 'username_taken');
  const reserved = await c.register({ username: 'admin', email: 'other2@x.com' });
  assert.equal(reserved.body.message, 'username_reserved');
  const badFormat = await c.register({ username: 'Bad Name!', email: 'other3@x.com' });
  assert.equal(badFormat.body.message, 'username_invalid');
});

test('سياسة كلمة المرور وتأكيد المطابقة من الخادم', async () => {
  const c = new Client(srv);
  const weak = await c.register({ username: 'weakpw_user', password: 'short' });
  assert.equal(weak.body.message, 'weak_password');
  const mismatch = await c.register({ username: 'mismatch_user', password: 'Passw0rdSecure!', confirm_password: 'Different1A' });
  assert.equal(mismatch.body.message, 'password_mismatch');
  const noQuestions = await c.register({ username: 'noq_user', security_questions: [] });
  assert.equal(noQuestions.body.message, 'recovery_questions_required');
});

test('دخول باسم المستخدم (غير حساس للحالة) وكلمة مرور خاطئة → 401 موحد', async () => {
  const c = new Client(srv);
  const reg = await c.register({ username: 'login_case_user' });
  assert.equal(reg.status, 200);
  const bad = await c.login('login_case_user', 'WrongPass1X');
  assert.equal(bad.status, 401);
  assert.equal(bad.body.message, 'invalid_credentials');
  const okLogin = await c.login('LOGIN_CASE_USER', 'Passw0rdSecure!');
  assert.equal(okLogin.status, 200);
  assert.equal(okLogin.body.user.username, 'login_case_user');
});

test('الجلسة المستمرة: Access قصير + Refresh يدور، ولا يُطلب دخول كل تشغيل', async () => {
  const c = new Client(srv);
  await c.register({ username: 'persist_user' });
  const r1 = await c.post('/auth/refresh', { refresh_token: c.refresh });
  assert.equal(r1.status, 200);
  const j1 = await r1.json();
  assert.ok(j1.access_token && j1.refresh_token && j1.refresh_token !== c.refresh, 'دوران صحيح');
  // الرمز الجديد يعمل
  c.token = j1.access_token; c.refresh = j1.refresh_token;
  const me = await c.json('/auth/me');
  assert.equal(me.status, 200);
});

test('كشف إعادة استخدام Refresh → إبطال العائلة كاملة (سرقة محتملة)', async () => {
  const c = new Client(srv);
  await c.register({ username: 'reuse_user' });
  const oldRefresh = c.refresh;
  const r1 = await c.post('/auth/refresh', { refresh_token: oldRefresh });
  assert.equal(r1.status, 200);
  const r2 = await c.post('/auth/refresh', { refresh_token: oldRefresh }); // إعادة استخدام
  assert.equal(r2.status, 401);
  assert.equal((await r2.json()).message, 'refresh_reuse_detected');
  // الجلسة الجديدة (العائلة) أُبطلت أيضاً
  const me = await c.json('/auth/me');
  assert.equal(me.status, 401, 'العائلة كلها ملغاة');
});

test('الخروج من جميع الأجهزة + إدراج الأجهزة وإلغاء جهاز بعينه', async () => {
  const c1 = new Client(srv);
  const reg = await c1.register({ username: 'multi_dev_user' });
  const c2 = new Client(srv);
  const l2 = await c2.login('multi_dev_user', 'Passw0rdSecure!');
  assert.equal(l2.status, 200);
  const devs = await c1.json('/auth/devices');
  assert.ok(devs.body.items.length >= 2, 'جهازان على الأقل');
  assert.ok(devs.body.items.some(d => d.current), 'الجلسة الحالية معلمة');
  const other = devs.body.items.find(d => !d.current);
  const del = await c1.del(`/auth/devices/${other.id}`);
  assert.equal(del.status, 200);
  const after = await c2.json('/auth/me');
  assert.equal(after.status, 401, 'جلسة الجهاز الآخر أُبطلت');
});

test('تغيير كلمة المرور يبطل بقية الجلسات ويبقي الحالية', async () => {
  const c1 = new Client(srv);
  await c1.register({ username: 'pw_change_user' });
  const c2 = new Client(srv);
  await c2.login('pw_change_user', 'Passw0rdSecure!');
  const ch = await c1.post('/auth/password/change', { current_password: 'Passw0rdSecure!', new_password: 'BrandNew1Secure' });
  assert.equal(ch.status, 200);
  const j = await ch.json();
  assert.ok(j.other_sessions_revoked >= 1);
  const old = await c2.json('/auth/me');
  assert.equal(old.status, 401);
  const relogin = await new Client(srv).login('pw_change_user', 'BrandNew1Secure');
  assert.equal(relogin.status, 200);
});

test('تسجيل دخول إداري/محلل منفصل عن المتداولين (الأدوار لا تتداخل)', async () => {
  const trader = new Client(srv);
  await trader.register({ username: 'role_trader' });
  const analystArea = await trader.post('/analyst/recommendations', { direction: 'BUY', entry: 1 });
  assert.equal(analystArea.status, 403, 'متداول لا ينشر توصيات (403 — مصادق لكن غير مصرح)');
  const adminNoSess = await trader.adminGet('/api/overview/dashboard');
  assert.equal(adminNoSess.status, 401, 'متداول لا يرى لوحة الإدارة');
});

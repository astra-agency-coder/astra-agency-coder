'use strict';
/** اختبارات استرداد الحساب: أسئلة موحدة بلا كشف وجود، محاولات مقفلة، Recovery Codes، إلغاء الجلسات بعد الاستعادة. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9702;
let srv;

test.before(async () => { srv = await startServer(PORT); });
test.after(() => srv.kill());

test('أسئلة الاسترداد: نفس شكل الاستجابة لحساب موجود وغير موجود (لا كشف وجود)', async () => {
  const c = new Client(srv);
  await c.register({ username: 'rec_known', a1: 'جدة', a2: 'خالد' });
  const known = await c.post('/recovery/questions', { username: 'rec_known' }).then(r => r.json());
  const ghost = await c.post('/recovery/questions', { username: 'ghost_user_xyz' }).then(r => r.json());
  assert.ok(Array.isArray(known.questions) && known.questions.length >= 2);
  assert.ok(Array.isArray(ghost.questions) && ghost.questions.length >= 2, 'المفقود يعيد أسئلة عامة');
  // الشكل موحد — لا يفرق المهاجم بينهما من البنية
  assert.equal(Object.keys(known).sort().join(','), Object.keys(ghost).sort().join(','));
});

test('الإجابات موحدة التنسيق: تسامح بسيط في المسافات والحروف مع رفض الخطأ الجوهري', async () => {
  const c = new Client(srv);
  await c.register({ username: 'rec_norm', a1: 'جـدة  ', a2: 'خالد' });
  const v = await c.post('/recovery/verify', { username: 'rec_norm', answers: ['جدة', 'خالد'] }).then(r => r.json());
  assert.ok(v.recovery_token, 'الإجابات الموحدة تقبل');
  const wrong = await new Client(srv).post('/recovery/verify', { username: 'rec_norm', answers: ['الرياض', 'أحمد'] }).then(r => r.json());
  assert.equal(wrong.message, 'recovery_failed');
});

test('فشل الاسترداد لا يكشف إن كان الخطأ في الاسم أو الإجابات', async () => {
  const c = new Client(srv);
  const ghostFail = await c.post('/recovery/verify', { username: 'no_such_user', answers: ['x', 'y'] }).then(r => r.json());
  const knownFail = await c.post('/recovery/verify', { username: 'rec_norm', answers: ['خطأ1', 'خطأ2'] }).then(r => r.json());
  assert.equal(ghostFail.message, 'recovery_failed');
  assert.equal(knownFail.message, 'recovery_failed');
});

test('إعادة التعيين بعد نجاح الاسترداد: تبطل الجلسات وتقبل كلمة المرور الجديدة فقط', async () => {
  const c1 = new Client(srv);
  await c1.register({ username: 'rec_reset_user', a1: 'مكة', a2: 'سامي' });
  const c2 = new Client(srv);
  await c2.login('rec_reset_user', 'Passw0rdSecure!');
  const v = await c1.post('/recovery/verify', { username: 'rec_reset_user', answers: ['مكة', 'سامي'] }).then(r => r.json());
  const weak = await c1.post('/recovery/reset', { recovery_token: v.recovery_token, new_password: 'weak' }).then(r => r.json());
  assert.equal(weak.message, 'weak_password');
  const resetResp = await c1.post('/recovery/reset', { recovery_token: v.recovery_token, new_password: 'Recovered1Pass' });
  assert.equal(resetResp.status, 200);
  const reset = await resetResp.json();
  assert.ok(reset.sessions_revoked >= 1, 'الجلسات القديمة أُلغيت وفق السياسة');
  const oldSession = await c2.json('/auth/me');
  assert.equal(oldSession.status, 401, 'الجلسة القديمة ماتت');
  const relogin = await new Client(srv).login('rec_reset_user', 'Recovered1Pass');
  assert.equal(relogin.status, 200);
  const reuse = await c1.post('/recovery/reset', { recovery_token: v.recovery_token, new_password: 'Another1PassX' }).then(r => r.json());
  assert.equal(reuse.message, 'invalid_recovery_token', 'التوكن استخدام واحد');
});

test('Recovery Codes: استخدام واحد ثم يبطل، وتوليد جديد بجلسة صالحة', async () => {
  const c = new Client(srv);
  const reg = await c.register({ username: 'rec_codes_user' });
  const codes = reg.body.recovery_codes;
  const use = await c.post('/recovery/code', { username: 'rec_codes_user', code: codes[0] }).then(r => r.json());
  assert.ok(use.recovery_token, 'الكود الصحيح صدر توكن استرداد');
  const again = await c.post('/recovery/code', { username: 'rec_codes_user', code: codes[0] }).then(r => r.json());
  assert.equal(again.message, 'recovery_failed', 'الكود المستهلك لا يعمل');
  const wrong = await c.post('/recovery/code', { username: 'rec_codes_user', code: 'TOTALLYWRONG' }).then(r => r.json());
  assert.equal(wrong.message, 'recovery_failed');
  // توليد مجموعة جديدة بجلسة صالحة — القديمة كلها تبطل
  const regen = await c.post('/auth/recovery-codes/regenerate', {}).then(r => r.json());
  assert.equal(regen.recovery_codes.length, 6);
  const oldCode = await c.post('/recovery/code', { username: 'rec_codes_user', code: codes[1] }).then(r => r.json());
  assert.equal(oldCode.message, 'recovery_failed', 'الكود القديم أُبطل');
});

test('سجل محاولات الاسترداد يوثق النجاح والفشل (مراقبة الأنشطة المشبوهة)', async () => {
  const store = await srv.store();
  assert.ok(store.recoveryAttempts.some(a => a.ok === false), 'فشل مسجل');
  assert.ok(store.recoveryAttempts.some(a => a.ok === true), 'نجاح مسجل');
  assert.ok(store.recoveryAttempts.every(a => a.ip), 'IP مسجل');
});

test('قفل الاسترداد بعد محاولات متكررة (Rate Limiting + لا تسهيل تخمين)', async () => {
  const c = new Client(srv);
  await c.register({ username: 'rec_lock_user', a1: 'أ', a2: 'ب' });
  let last = null;
  for (let i = 0; i < 8; i++) {
    last = await c.post('/recovery/verify', { username: 'rec_lock_user', answers: ['خطأ' + i, 'خطأ' + i] });
  }
  assert.equal(last.status, 429, 'انغلقت بعد الحد');
  const correct = await c.post('/recovery/verify', { username: 'rec_lock_user', answers: ['أ', 'ب'] });
  assert.equal(correct.status, 429, 'حتى الإجابة الصحيحة مقفلة خلال النافذة — ضد التخمين الآلي');
});

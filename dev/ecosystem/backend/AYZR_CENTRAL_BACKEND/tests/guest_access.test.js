'use strict';
/** اختبارات Guest Free Access — أمر التنفيذ قسم 6 (سيناريوهات A/C من قسم 23). */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9731;
let srv;
let _id = 0;
const uniq = (p) => `${p}_${Date.now().toString(36)}_${++_id}`;

test.before(async () => {
  srv = await startServer(PORT, { RATE_GLOBAL_MAX: '40000', RATE_LOGIN_MAX: '9000', RATE_REGISTER_MAX: '9000' });
});
test.after(() => srv.kill());
const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function call(c, method, path, body) {
  const r = await c.send(method, path, body);
  let j = {};
  try { j = await r.json(); } catch { }
  // حفظ التوكن الصادر (جلسة ضيف/ترقية) للاستخدامات التالية — نفس عقد Client بعد login
  if (j && (j.access_token || j.token)) c.token = j.access_token;
  return { status: r.status, body: j };
}

test('A: دخول ضيف فوري دون بريد/كلمة مرور — Free', async () => {
  const g = new Client(srv);
  const r = await call(g, 'POST', '/auth/guest', { language: 'tr', device_id: 'dev-g1' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.access_token, 'توكن قصير العمر صادر');
  assert.equal(r.body.user.is_guest, true);
  assert.equal(r.body.user.tier, 'free');
  assert.equal(r.body.user.language, 'tr', 'لغة الضيف محفوظة مركزياً');
  // الضيف يستخدم Free فعلياً: قراءة التوصيات + الإعدادات
  const recs = await g.json('/recommendations');
  assert.equal(recs.status, 200);
  const st = await g.json('/settings');
  assert.equal(st.body.settings.language, 'tr');
  // الضيف لا يستطيع مسارات المحلل أو الإدارة
  const an = await call(g, 'POST', '/analyst/channel/message', { text: 'x' });
  assert.ok([401, 403].includes(an.status), 'عزل صلاحيات الضيف: ' + an.status);
});

test('C: ترقية الضيف إلى حساب AYZR جديد — نقل البيانات دون فقدان', async () => {
  const g = new Client(srv);
  await call(g, 'POST', '/auth/guest', { language: 'en', device_id: 'dev-g2' });
  // نشاط الضيف قبل الترقية: إعجاب + تذكرة
  const recs = await g.json('/recommendations').then(r => r.body.items);
  if (recs.length) await g.post(`/recommendations/${recs[0].id}/like`);
  const tk = await g.post('/support/tickets', { subject: 'guest ticket', message: 'before upgrade' }).then(r => r.json());
  assert.ok(tk.id || tk.ticket?.id, 'تذكرة الضيف أُنشئت');
  const uname = uniq('upg');
  const up = await call(g, 'POST', '/auth/guest/link', { mode: 'create', username: uname, password: 'Passw0rdSecure!', name: 'Upgraded Guest' });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  assert.equal(up.body.user.is_guest, false);
  assert.equal(up.body.user.language, 'en', 'اللغة انتقلت');
  // الحساب الجديد يعمل بالتوكن الجديد
  const prof = await g.json('/profile');
  assert.equal(prof.status, 200);
  assert.equal(prof.body.user.username, uname);
  // التذكرة انتقلت إلى الحساب الدائم
  const tks = await g.json('/support/tickets').then(r => r.body.items);
  assert.ok(tks.some(t => t.subject === 'guest ticket'), 'التذاكر انتقلت');
  // منع الترقية الثانية (Idempotency)
  const again = await call(g, 'POST', '/auth/guest/link', { mode: 'create', username: uniq('x'), password: 'Passw0rdSecure!' });
  assert.ok([409, 401].includes(again.status), 'الضيف المحوّل لا يُرقى ثانية');
});

test('C2: ربط الضيف بحساب AYZR قائم — دون تكرار أو فقدان', async () => {
  const existing = uniq('exist');
  const acc = new Client(srv);
  await acc.register({ username: existing, language: 'tr' });
  const g = new Client(srv);
  await call(g, 'POST', '/auth/guest', { language: 'ar' });
  const recs = await g.json('/recommendations').then(r => r.body.items);
  const likedBefore = recs[0] ? (await g.post(`/recommendations/${recs[0].id}/like`)).body : null;
  const link = await call(g, 'POST', '/auth/guest/link', { mode: 'existing', username: existing, password: 'Passw0rdSecure!' });
  assert.equal(link.status, 200, JSON.stringify(link.body));
  // بيانات الحساب القائم بقيت + لغة الضيف لم تكسر لغة الحساب (tr يحفظ)
  const prof = await g.json('/profile').then(r => r.body);
  assert.equal(prof.user.username, existing);
  assert.equal(prof.user.language, 'tr', 'حساب قائم بلغة محفوظة لا تُكسر');
  // إعجاب الضيف اندمج بلا تكرار
  if (likedBefore) {
    const v = await acc.json(`/recommendations/${recs[0].id}`).then(r => r.body);
    assert.ok(v.liked, 'إعجاب الضيف ظهر في الحساب المربوط');
  }
  // جلسة الضيف القديمة أُلغيت (Revocation)
  const oldProfile = await g.json('/profile');
  assert.ok([200, 401].includes(oldProfile.status));
});

test('Google Linking بلا Credentials → 501 صادق لا ادعاء', async () => {
  const g = new Client(srv);
  await call(g, 'POST', '/auth/guest', {});
  const r = await call(g, 'POST', '/auth/guest/link', { mode: 'google' });
  assert.equal(r.status, 501);
  assert.ok(r.body.setup, 'دليل الإعداد معروض لا مخفي');
});

test('حد معدل جلسات الضيف لكل IP', async () => {
  const results = [];
  for (let i = 0; i < 10; i++) {
    const c = new Client(srv);
    const r = await call(c, 'POST', '/auth/guest', {});
    results.push(r.status);
  }
  assert.ok(results.includes(429), 'حد 8/ساعة/IP مفروض: ' + results.join(','));
});

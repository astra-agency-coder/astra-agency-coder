'use strict';
/** اختبارات الجولة البصرية: النشر المجدول (Scheduled Publishing) + إدارة مشاهد Experience AYZR. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9743;
let srv, owner;
let _id = 0;
const uniq = (p) => `${p}_${Date.now().toString(36)}_${++_id}`;

async function adminSend(method, p, body) {
  const r = await owner.adminSend(method, p, body);
  return { status: r.status, j: await r.json() };
}
async function elevate() {
  await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
}

test.before(async () => {
  srv = await startServer(PORT, { RATE_GLOBAL_MAX: '40000', AYZR_TEST_MODE: '1' });
  owner = new Client(srv);
  await owner.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  await elevate();
});
test.after(() => srv.kill());

test('Scheduled Publishing: مقال مجدول مستقبلاً مخفي، ويظهر تلقائياً عند حلول الموعد', async () => {
  await elevate();
  const a = await adminSend('POST', '/api/cms/articles', {
    title: { ar: 'مقال مجدول', en: 'Scheduled article', tr: 'Zamanlanmış makale' },
    excerpt: { ar: 'مقدمة', en: 'Intro', tr: 'Giriş' },
    body: { ar: 'النص الكامل', en: 'Full text', tr: 'Tam metin' },
    category: 'education', reason: 'إنشاء مقال لاختبار الجدولة',
  });
  const id = a.j.article.id;
  // جدولة بمستقبل بعيد → لا يظهر للزوار
  const sch = await adminSend('POST', `/api/cms/articles/${id}/schedule`, {
    scheduledAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    reason: 'جدولة النشر بعد أسبوع — حملة محتوى',
  });
  assert.equal(sch.status, 200, JSON.stringify(sch.j));
  assert.equal(sch.j.article.status, 'scheduled');
  const pub = new Client(srv);
  const before = await pub.json('/public/cms/articles').then(r => r.body.items);
  assert.ok(!before.find(x => x.id === id), 'المقال المجدول مستقبلاً مخفي');
  // إعادة جدولة بالماضي → يظهر فوراً (نفس آلية الحلول التلقائية عند القراءة)
  const past = await adminSend('POST', `/api/cms/articles/${id}/schedule`, {
    scheduledAt: new Date(Date.now() - 60000).toISOString(),
    reason: 'اختبار الحلول التلقائية للموعد',
  });
  assert.equal(past.status, 200);
  const after = await pub.json('/public/cms/articles?lang=en').then(r => r.body.items);
  const item = after.find(x => x.id === id);
  assert.ok(item, 'المقال المجدول يظهر تلقائياً بعد الموعد دون cron');
  assert.equal(item.title, 'Scheduled article');
  // رفض تاريخ غير صالح
  const bad = await adminSend('POST', `/api/cms/articles/${id}/schedule`, { scheduledAt: 'not-a-date', reason: 'اختبار رفض تاريخ فاسد' });
  assert.equal(bad.status, 400);
});

test('Showcase CMS: إعداد المشاهد من اللوحة يصل للموقع العام بثلاث لغات + رفض صور غير آمنة', async () => {
  await elevate();
  const put = await adminSend('PUT', '/api/cms/showcase', {
    scenes: [
      { kicker: { ar: 'المشهد الأول', en: 'Scene one', tr: 'Birinci' }, title: { ar: 'عنوان معدل', en: 'Edited title', tr: 'Düzenlenmiş' }, text: { ar: 'نص', en: 'Text', tr: 'Metin' }, image: '/public/images/app-showcase/light/01-home.webp' },
      { kicker: { ar: 'المشهد الثاني', en: 'Scene two', tr: 'İkinci' }, title: { ar: 'عنوان 2', en: 'Title 2', tr: 'Başlık 2' }, text: { ar: 'نص 2', en: 'Text 2', tr: 'Metin 2' }, image: 'javascript:alert(1)' },
    ],
    reason: 'تحديث نصوص مشاهد العرض وترتيبها من لوحة المالك',
  });
  assert.equal(put.status, 200, JSON.stringify(put.j));
  assert.equal(put.j.scenes[1].image, null, 'الصور غير الآمنة تُرفض (بلا javascript:)');
  const pub = new Client(srv);
  const s = await pub.json('/public/cms/showcase?lang=en').then(r => r.body);
  assert.equal(s.scenes[0].title, 'Edited title');
  assert.equal(s.scenes[0].image, '/public/images/app-showcase/light/01-home.webp');
  const ar = await pub.json('/public/cms/showcase?lang=ar').then(r => r.body);
  assert.equal(ar.scenes[0].kicker, 'المشهد الأول');
});

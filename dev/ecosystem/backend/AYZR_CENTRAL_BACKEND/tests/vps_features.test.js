'use strict';
/** اختبارات أمر التنفيذ الشامل: بنرات 3 لغات + تتبع + رفع + CMS + ذهب حقيقي + AI. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9741;
let srv, owner;
let _id = 0;
const uniq = (p) => `${p}_${Date.now().toString(36)}_${++_id}`;
const wait = (ms) => new Promise(r => setTimeout(r, ms));

async function adminSend(method, p, body) {
  const r = await owner.adminSend(method, p, body);
  const j = await r.json();
  return { status: r.status, j };
}
async function elevate() {
  await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
}

test.before(async () => {
  srv = await startServer(PORT, { RATE_GLOBAL_MAX: '40000', RATE_LOGIN_MAX: '9000', AYZR_TEST_MODE: '1' });
  owner = new Client(srv);
  await owner.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  await elevate();
});
test.after(() => srv.kill());

// ═══ قسم 7: بنر ثلاثي اللغات + استهداف + مواضع + تتبع + تحليلات ═══
test('بنر متعدد اللغات يصل كل مستخدم بلغته + تتبع ظهور/نقر + CTR', async () => {
  await elevate();
  const cr = await adminSend('POST', '/api/ads/banners', {
    name: 'launch-ar', title: 'انضم إلى AYZR VIP', subtitle: 'توصيات ذهب باحترافية',
    title_i18n: { ar: 'انضم إلى AYZR VIP', en: 'Join AYZR VIP', tr: 'AYZR VIP katılın' },
    subtitle_i18n: { ar: 'توصيات ذهب', en: 'Pro gold signals', tr: 'Profesyonel altın' },
    ctaKind: 'internal_route', ctaRoute: '/settings', ctaLabel: 'اعرف المزيد',
    cta_label_i18n: { ar: 'اعرف المزيد', en: 'Learn more', tr: 'Daha fazla' },
    status: 'active', audience: 'all', positions: ['home_top'], priority: 5,
    reason: 'إنشاء بنر إطلاق ثلاثي اللغات من اللوحة',
  });
  assert.equal(cr.status, 200, JSON.stringify(cr.j));
  const id = cr.j.banner.id;
  const ar = new Client(srv);
  await ar.register({ username: uniq('bnar') });
  const tr = new Client(srv);
  await tr.register({ username: uniq('bntr'), language: 'tr' });
  const arB = await ar.json('/banners?lang=ar').then(r => r.body.items.find(b => b.id === id));
  const trB = await tr.json('/banners?lang=tr').then(r => r.body.items.find(b => b.id === id));
  assert.equal(arB.title, 'انضم إلى AYZR VIP');
  assert.equal(trB.title, 'AYZR VIP katılın', 'العربية للعربي والتركية للتركي');
  assert.deepEqual(trB.positions, ['home_top']);
  const g = new Client(srv);
  await g.send('POST', '/banners/impression', { banner_id: id, platform: 'web', lang: 'tr' });
  await g.send('POST', '/banners/click', { banner_id: id, platform: 'web', lang: 'tr' });
  const an = await adminSend('GET', '/api/ads/banners/analytics');
  const row = an.j.items.find(x => x.bannerId === id);
  assert.ok(row.impressions >= 1 && row.clicks >= 1, 'الأحداث سُجلت');
  assert.ok(row.ctr > 0);
  assert.ok(row.history.length >= 1, 'سجل التعديلات');
});

test('رفع صورة البانر: MIME/حجم — رفض غير الصور', async () => {
  await elevate();
  const tinyPng = 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ...Array(150).fill(7)]).toString('base64');
  const ok1 = await adminSend('POST', '/api/ads/banners/upload', { data_uri: tinyPng, reason: 'رفع صورة اختبار صالحة' });
  assert.equal(ok1.status, 200, JSON.stringify(ok1.j));
  assert.ok(ok1.j.url.startsWith('/uploads/'));
  const bad = await adminSend('POST', '/api/ads/banners/upload', { data_uri: 'data:application/javascript;base64,Zm9v', reason: 'محاولة رفع ملف تنفيذي — يجب الرفض' });
  assert.equal(bad.status, 400, 'ملفات غير الصور تُرفض');
});

// ═══ قسم 18: CMS — Draft/Publish بثلاث لغات + قراءة عامة ═══
test('CMS: مسودة مخفية حتى Publish + قراءة عامة بثلاث لغات', async () => {
  await elevate();
  const a = await adminSend('POST', '/api/cms/articles', {
    title: { ar: 'أساسيات الذهب', en: 'Gold basics', tr: 'Altın temelleri' },
    excerpt: { ar: 'مقدمة', en: 'Intro', tr: 'Giriş' },
    body: { ar: 'نص تعليمي عن الذهب', en: 'Educational gold text', tr: 'Altın eğitim metni' },
    category: 'education', reason: 'إنشاء محتوى تعليمي مفتوح للزوار',
  });
  assert.equal(a.status, 200);
  const artId = a.j.article.id;
  const pub = new Client(srv);
  const before = await pub.json('/public/cms/articles').then(r => r.body.items);
  assert.ok(!before.find(x => x.id === artId), 'المسودة مخفية عن الزوار');
  const pub1 = await adminSend('POST', `/api/cms/articles/${artId}/publish`, { reason: 'نشر المقال التعليمي' });
  assert.equal(pub1.status, 200);
  const after = await pub.json('/public/cms/articles?lang=en').then(r => r.body.items);
  const item = after.find(x => x.id === artId);
  assert.ok(item, 'المنشور ظاهر');
  assert.equal(item.title, 'Gold basics');
  const full = await pub.json(`/public/cms/articles/${artId}?lang=tr`).then(r => r.body.article);
  assert.equal(full.body, 'Altın eğitim metni');
});

test('الأسعار من الإعدادات المركزية — Free/Pro/VIP فقط', async () => {
  const pub = new Client(srv);
  const s = await pub.json('/public/cms/summary').then(r => r.body);
  assert.ok(Array.isArray(s.pricing));
  assert.ok(s.pricing.every(p => ['free', 'pro', 'vip'].includes(p.id)), 'لا Plus: ' + JSON.stringify(s.pricing.map(p => p.id)));
});

// ═══ قسم 16: بيانات الذهب الحقيقية ═══
test('GET /market/real — بيانات حقيقية أو حالة صادقة', async () => {
  const c = new Client(srv);
  const r = await c.json('/market/real');
  assert.equal(r.status, 200);
  const b = r.body;
  assert.ok(['good', 'partial', 'unavailable'].includes(b.quality));
  if (b.quality === 'unavailable') {
    assert.ok(b.errors.length, 'سبب عدم التوفر معروض لا مخفي');
  } else {
    assert.equal(b.symbol, 'XAUUSD');
    assert.equal(b.source, 'yahoo_finance');
    assert.ok(b.spot?.price > 0 || b.errors.length);
    assert.ok(String(b.note).includes('حقيقية'));
  }
});

// ═══ قسم 10: AI Analysis — دورة كاملة ═══
test('AI: طلب → توليد → مراجعة → نشر → المستخدم يرى باللغة + التصريح', async () => {
  const analyst = new Client(srv);
  const lg = await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  assert.equal(lg.status, 200);
  const r = await analyst.send('POST', '/analyst/ai/request', { depth: 'quick', timeframes: ['daily'], audiences: ['all'] });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  const rid = j.request.id;
  await wait(20000); // توليد عبر z-ai المحلي أو فشل صادق
  const det = await analyst.json('/analyst/ai/' + rid).then(x => x.body.request);
  assert.ok(['ready', 'failed'].includes(det.status), 'ready أو failed صادق — ' + det.status);
  if (det.status === 'ready') {
    assert.ok(det.result.data_freshness, 'حداثة البيانات موثقة');
    assert.ok(det.result.scenarios.every(s => s.conditions_activation && s.conditions_invalidation), 'شروط تفعيل وإبطال لكل سيناريو');
    const rev = await analyst.send('POST', `/analyst/ai/${rid}/review`, { decision: 'approve' });
    assert.equal(rev.status, 200);
    const en = new Client(srv);
    await en.register({ username: uniq('aien'), language: 'en' });
    const feed = await en.json('/ai/analyses').then(x => x.body.items);
    const mine = feed.find(x => x.id === rid);
    assert.ok(mine, 'المنشور ظاهر للمستخدم');
    assert.ok(String(mine.disclaimer).includes('ليس توصية'), 'التصريح دائماً');
    assert.notEqual(mine.summary, null);
  } else {
    assert.ok(det.error, 'سبب الفشل موثق: ' + det.error);
  }
});

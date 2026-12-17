'use strict';
/** اختبارات الإعلانات/إخلاء المسؤولية/قنوات الدعم عبر واجهات الإدارة الرسمية (بلا تلاعب بالملفات). */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9704;
let srv, owner, user;

test.before(async () => {
  srv = await startServer(PORT);
  owner = new Client(srv);
  const l = await owner.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  assert.equal(l.status, 200, 'دخول المالك');
  await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
  user = new Client(srv);
  await user.register({ username: 'ads_disc_user' });
});

test.after(() => srv.kill());

// ---------- الإعلانات ----------
test('البانرات المرجعية تظهر وفق الاستهداف: Free يرى بانر Free، والبانرات النشطة فقط', async () => {
  const feed = await user.json('/banners');
  assert.equal(feed.status, 200);
  const ids = feed.body.items.map(b => b.id);
  assert.ok(ids.includes('bn-1'), 'بانر الجميع');
  assert.ok(ids.includes('bn-2'), 'بانر Free لمستخدم Free');
});

test('إنشاء إعلان جديد من اللوحة (عدد غير محدود) بوجهة HTTPS صحيحة', async () => {
  const r = await owner.adminSend('POST', '/api/ads/banners', {
    name: 'new-feature', title: 'تعرّف على ميزة جديدة', subtitle: 'شرح ميزة التحديث الأخير',
    imageUrl: 'https://cdn.ayzr.example/banners/feature.png', ctaLabel: 'اكتشف', ctaRoute: 'https://ayzr.app/features/new', ctaKind: 'custom_https',
    type: 'image_title_subtitle_button', status: 'active', order: 3, audience: 'all', platform: 'all', language: 'ar',
    reason: 'حملة إعلانية لترويج ميزة جديدة — قرار المالك',
  });
  const created = await r.json();
  assert.equal(r.status, 200, JSON.stringify(created).slice(0, 120));
  const feed = await user.json('/banners');
  assert.ok(feed.body.items.some(b => b.id === created.banner.id && b.title.includes('ميزة')), 'الإعلان الجديد يصل التطبيق فوراً');
});

test('رفض الروابط غير الآمنة: JavaScript URI وhttp وroute خاطئة تُرفض من الخادم', async () => {
  const jsUri = await owner.adminSend('POST', '/api/ads/banners', { name: 'x1', title: 'x', ctaKind: 'website_url', ctaRoute: 'javascript:alert(1)', reason: 'محاولة رابط JS — يجب الرفض' });
  assert.equal(jsUri.status, 400);
  const httpUrl = await owner.adminSend('POST', '/api/ads/banners', { name: 'x2', title: 'x', ctaKind: 'website_url', ctaRoute: 'http://ayzr.com/x', reason: 'محاولة رابط غير آمن — HTTPS إلزامي' });
  assert.equal(httpUrl.status, 400);
  const openRedirect = await owner.adminSend('POST', '/api/ads/banners', { name: 'x3', title: 'x', ctaKind: 'internal_route', ctaRoute: 'https://evil.example.com', reason: 'محاولة وجهة خارجية على مسار داخلي' });
  assert.equal(openRedirect.status, 400);
});

test('جدولة انتهاء: بانر تنتهي صلاحيته يختفي من التطبيق ويبقى سجله (أرشفة لا حذف)', async () => {
  const created = await owner.adminSend('POST', '/api/ads/banners', {
    name: 'limited', title: 'عرض محدود', imageUrl: 'https://cdn.ayzr.example/x.png', ctaLabel: 'استفد', ctaRoute: 'ayzr://subscription', ctaKind: 'deep_link',
    status: 'active', audience: 'all', reason: 'عرض موقت لاختبار الجدولة',
  }).then(r => r.json());
  const id = created.banner.id;
  const before = await user.json('/banners');
  assert.ok(before.body.items.some(b => b.id === id), 'ظاهر قبل الانتهاء');
  const end = await owner.adminSend('PATCH', `/api/ads/banners/${id}`, { schedule: { start: new Date(Date.now() - 7200000).toISOString(), end: new Date(Date.now() - 3600000).toISOString() }, reason: 'انتهت مدة العرض المعتمدة' });
  assert.equal(end.status, 200);
  const after = await user.json('/banners');
  assert.ok(!after.body.items.some(b => b.id === id), 'مخفي بعد انتهاء الجدولة');
  const adminList = await owner.adminGet('/api/ads/banners?pageSize=50').then(r => r.json());
  assert.ok(adminList.items.some(b => b.id === id), 'السجل محفوظ — لا حذف تلقائي');
});

test('تحليلات الإعلانات: ظهور ونقرات وCTR حقيقية من أحداث التطبيق', async () => {
  await user.post('/ads/impression', { banner_id: 'bn-1' });
  await user.post('/ads/impression', { banner_id: 'bn-1' });
  await user.post('/ads/click', { banner_id: 'bn-1' });
  const an = await owner.adminGet('/api/ads/analytics').then(r => r.json());
  const bn1 = an.items.find(b => b.bannerId === 'bn-1');
  assert.ok(bn1.impressions >= 2, 'الظهورات مسجلة');
  assert.ok(bn1.clicks >= 1, 'النقرات مسجلة');
  assert.ok(bn1.ctr !== null && bn1.ctr > 0, 'CTR محسوب من الأحداث الفعلية');
});

// ---------- إخلاء المسؤولية ----------
test('إخلاء المسؤولية: قبول مرة واحدة، ثم نسخة جديدة تعيد الطلب فقط', async () => {
  const cur = await user.json('/disclaimer/current');
  assert.equal(cur.body.requires_acceptance, true);
  const acc = await user.post('/disclaimer/accept', { locale: 'ar', app_version: '1.4.2' }).then(r => r.json());
  assert.equal(acc.version, '1.0.0');
  const again = await user.json('/disclaimer/current');
  assert.equal(again.body.requires_acceptance, false, 'لا تكرار لنفس الإصدار');
  const stats1 = await owner.adminGet('/api/disclaimer/stats').then(r => r.json());
  assert.ok(stats1.byVersion.find(v => v.version === '1.0.0').consents >= 1, 'إحصائية الموافقة');
  // نشر نسخة جديدة (حساسة)
  const freshAdmin = new Client(srv);
  const freshLogin = await freshAdmin.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  assert.equal(freshLogin.status, 200, 'دخول مالك بجلسة جديدة غير مرتفعة');
  const noElev = await freshAdmin.adminSend('POST', '/api/disclaimer/versions', { version: '2.0.0', textAr: 'نص محدث جوهرياً ' + 'و'.repeat(60), reason: 'تحديث إخلاء المسؤولية' });
  assert.equal(noElev.status, 428, 'بلا إعادة تحقق → 428');
  const elev = await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
  assert.equal(elev.status, 200);
  const pub = await owner.adminSend('POST', '/api/disclaimer/versions', { version: '2.0.0', textAr: 'نص إخلاء مسؤولية محدث جوهرياً يتضمن تفاصيل إضافية عن مخاطر التداول والرافعة المالية وسياسة إدارة المخاطر.' + 'و'.repeat(40), reason: 'تحديث جوهري لنص إخلاء المسؤولية بقرار المالك' });
  assert.equal(pub.status, 200);
  const after = await user.json('/disclaimer/current');
  assert.equal(after.body.version, '2.0.0', 'النسخة الجديدة نشطة');
  assert.equal(after.body.requires_acceptance, true, 'تعيد طلب الموافقة للنسخة الجديدة فقط');
  const acc2 = await user.post('/disclaimer/accept', { locale: 'ar' }).then(r => r.json());
  assert.equal(acc2.version, '2.0.0');
  const versions = await owner.adminGet('/api/disclaimer/versions').then(r => r.json());
  assert.equal(versions.items.filter(v => v.version === '1.0.0').length, 1, 'سجل الإصدارات محفوظ');
  assert.ok(versions.items.find(v => v.version === '1.0.0').consents >= 1, 'موافقات 1.0.0 محفوظة');
});

// ---------- قنوات الدعم ----------
test('قنوات الدعم للمستخدم: روابط رسمية t.me/wa.me مبنية من إعدادات المالك', async () => {
  const r = await user.json('/support/channels');
  const items = r.body.items;
  assert.ok(items.every(i => i.url.startsWith('https://t.me/') || i.url.startsWith('https://wa.me/')));
  assert.equal(items.find(i => i.kind === 'telegram').url, 'https://t.me/ayzr_support');
  assert.equal(items.find(i => i.kind === 'whatsapp').url, 'https://wa.me/966500000000');
});

test('تغيير القنوات من اللوحة (حساسة): تحقق صارم من المدخلات ورفض الخاطئة', async () => {
  const badTg = await owner.adminSend('PATCH', '/api/support/channels', { telegram: { username: '1nvalid name!' }, reason: 'محاولة اسم Telegram غير صالح' });
  assert.equal(badTg.status, 400);
  const badWa = await owner.adminSend('PATCH', '/api/support/channels', { whatsapp: { phone: '0500000000' }, reason: 'محاولة رقم بلا رمز دولة — يرفض ويطلب E.164 صريح' });
  assert.equal(badWa.status, 400, 'بلا + صريح → رفض');
  const okUpd = await owner.adminSend('PATCH', '/api/support/channels', { telegram: { username: 'ayzr_help' }, order: ['whatsapp', 'telegram'], helperTextAr: 'الدعم متاح 24/7', reason: 'تحديث قنوات الدعم المعتمدة بقرار المالك' });
  assert.equal(okUpd.status, 200);
  const userView = await user.json('/support/channels');
  assert.equal(userView.body.items[0].kind, 'whatsapp', 'الترتيب الجديد انعكس فوراً');
  assert.equal(userView.body.items.find(i => i.kind === 'telegram').url, 'https://t.me/ayzr_help', 'الرابط تحدث من الإدارة');
});

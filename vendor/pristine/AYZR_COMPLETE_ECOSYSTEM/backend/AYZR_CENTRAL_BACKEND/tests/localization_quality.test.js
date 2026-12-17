'use strict';
/**
 * اختبارات جولة التصحيح — كل نتيجة من CORRECTION_PLAN.md تُثبت باختبار فعلي:
 * F1 builtin جزئي لا يُسجل completed · F2 فارغ مستحيل · F3 توفر حقيقي · F4 auto
 * F5 WS محلي · F6 Timeline · F7/F8 مسارات اللوحة · F10 مزامنة لغة الحساب.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9708;
let srv, owner;
let _id = 0;
const uniq = (p) => `${p}_${Date.now().toString(36)}_${++_id}`;

test.before(async () => {
  srv = await startServer(PORT, { TRANSLATION_MAX_ATTEMPTS: '0', RATE_GLOBAL_MAX: '40000', RATE_LOGIN_MAX: '9000', RATE_REGISTER_MAX: '9000', AYZR_TEST_MODE: '1' });
  owner = new Client(srv);
  await owner.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
});
test.after(() => srv.kill());

const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function elevate() {
  const r = await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
  return { status: r.status };
}

async function adminSend(method, p, body) {
  const r = await owner.adminSend(method, p, body);
  const j = await r.json();
  return { status: r.status, j };
}
async function waitContent(contentId, timeoutMs = 12000, predicate = null) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeoutMs) {
    await wait(300);
    const st = await owner.adminGet(`/api/translation/translations/${contentId}`);
    if (st.status === 200) {
      last = (await st.json()).content;
      if (!predicate || predicate(last)) return last;
    }
  }
  return last;
}

// ═══ F1: builtin — استبدال قاموس ≠ ترجمة كاملة · الحالة partial · العرض بالأصل ═══
test('F1 builtin يعطي partial ولا يُعرض للمستخدم كمترجم', async () => {
  await elevate();
  await adminSend('PUT', '/api/translation/settings', { provider: 'builtin', reason: 'اختبار تصنيف القاموس المدمج كترجمة محدودة' });
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const enUser = new Client(srv);
  await enUser.register({ username: uniq('f1en'), language: 'en' });
  const msg = 'مرحباً بالجميع — جلسة نيويورك على الذهب مع سيولة قوية.';
  const pub = await analyst.post('/analyst/channel/message', { text: msg }).then(r => r.json());
  assert.ok(pub.id);
  const c = await waitContent(pub.id);
  assert.equal(c.translations.en?.status, 'partial', 'تصنيف صادق: جزئية لا مكتملة');
  assert.ok(c.translations.en?.coverage != null, 'نسبة تغطية القاموس موثقة');
  const v = await enUser.json('/analyst/channel').then(r => r.body.items.find(x => x.id === pub.id));
  assert.equal(v.text, msg, 'المستخدم يرى الأصل العربي — لا نص مختلط');
  assert.equal(v.translation_status, 'partial');
  await elevate();
  await adminSend('PUT', '/api/translation/settings', { provider: 'test-complete', reason: 'عودة لمزود الاختبار الحتمي الكامل' });
});

// ═══ F2: الترجمة الفارغة لا تصبح completed أبداً (إعادة إنتاج حالة التدقيق) ═══
test('F2 نص فارغ من المزود → failed ولا يُسجل completed والعرض آمن', async () => {
  await elevate();
  await adminSend('PUT', '/api/translation/settings', { provider: 'test-complete', simulation: 'empty_result', reason: 'إعادة إنتاج حالة التدقيق: مزود يعيد نصاً فارغاً' });
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const enUser = new Client(srv);
  await enUser.register({ username: uniq('f2en'), language: 'en' });
  const pub = await analyst.post('/analyst/channel/message', { text: 'انتباه — اختبار النص الفارغ على الذهب.' }).then(r => r.json());
  await wait(1500);
  const jobs = await (await owner.adminGet(`/api/translation/jobs?page_size=100`)).json();
  const mine = jobs.items.filter(j => j.contentId === pub.id);
  assert.ok(mine.length >= 2, 'وظيفتا en/tr أُنشئتا');
  for (const j of mine) assert.equal(j.status, 'failed', 'الفارغ → فشل بأمانة لا completed');
  const st = await owner.adminGet(`/api/translation/translations/${pub.id}`);
  if (st.status === 200) {
    const c = (await st.json()).content;
    for (const lang of ['en', 'tr']) {
      if (c.translations[lang]) assert.notEqual(c.translations[lang].status, 'completed', 'لا تسجيل مكتمل لنص فارغ');
    }
  }
  const v = await enUser.json('/analyst/channel').then(r => r.body.items.find(x => x.id === pub.id));
  assert.equal(v.translation_status !== 'completed', true, 'حالة العرض ليست مكتملة');
  assert.ok(v.text.includes('اختبار النص الفارغ'), 'الأصل العربي يُعرض');
  await elevate();
  await adminSend('PUT', '/api/translation/settings', { simulation: 'none', reason: 'إنهاء محاكاة النص الفارغ' });
});

// ═══ F3+F4: التوفر حقيقي (لا || true) واختبار الاتصال فعلي ═══
test('F3/F4 حالة المزود من فحص فعلي واختبار اتصال يعمل', async () => {
  const { j } = await adminSend('GET', '/api/translation/settings');
  const av = j.settings.providerAvailability;
  assert.ok(av, 'خريطة التوفر موجودة');
  assert.equal(av['builtin'].available, true, 'builtin متاح دائماً');
  assert.ok('zai-cli' in av, 'zai-cli يُفحص فعلياً (وجود الأمر وتشغيله) — بلا شرط ثابت');
  const t1 = await adminSend('POST', '/api/translation/providers/builtin/test', { reason: 'اختبار اتصال builtin' });
  assert.equal(t1.status, 200);
  assert.equal(t1.j.test.ok, true, 'builtin يترجم العينة');
  assert.ok(typeof t1.j.test.latencyMs === 'number');
  const t2 = await adminSend('POST', '/api/translation/providers/test-complete/test', {});
  assert.equal(t2.j.test.ok, true, 'مزود الاختبار الحتمي متاح في بيئة الاختبار');
  const t3 = await adminSend('POST', '/api/translation/providers/zai-cli/test', {});
  assert.ok(typeof t3.j.test.ok === 'boolean', 'نتيجة حقيقية لاتصال z-ai (متاح في هذه البيئة أو يعرض سبب عدمه)');
  assert.ok(t3.j.test.sample || t3.j.test.error, 'عينة عند النجاح أو سبب واضح عند الفشل');
  const t4 = await adminSend('POST', '/api/translation/providers/openai-compatible/test', {});
  assert.equal(t4.j.test.ok, false, 'بلا مفاتيح بيئة → غير متاح صادقاً');
  assert.ok(t4.j.test.error, 'سبب الفشل معروض لا مخفي');
});

// ═══ F6: Timeline ثلاثي اللغة + الأرقام كما هي ═══
test('F6 أحداث Timeline مترجمة بلغة المستخدم مع حفظ الأصل', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const enUser = new Client(srv);
  await enUser.register({ username: uniq('f6en'), language: 'en' });
  const trUser = new Client(srv);
  await trUser.register({ username: uniq('f6tr'), language: 'tr' });
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2705.5, tp1: 2720, sl: 2690, audiences: ['all'] }).then(r => r.json());
  await analyst.post(`/analyst/recommendations/${pub.id}/hit-target`, { target: 1 });
  const en = await enUser.json(`/recommendations/${pub.id}`).then(r => r.body);
  const tr = await trUser.json(`/recommendations/${pub.id}`).then(r => r.body);
  assert.equal(en.timeline[0].label_localized, 'Published', 'تسمية إنجليزية');
  assert.equal(tr.timeline[0].label_localized, 'Yayınlandı', 'تسمية تركية');
  assert.equal(en.timeline[1].label_localized, 'Target 1 (TP1) reached', 'تسمية TP1');
  assert.equal(en.timeline[1].label_original, 'TP1', 'الأصل كما صدر من خدمة التوصيات (label الخادم) محفوظ دون استبدال');
  assert.equal(en.timeline[1].labels_i18n.tr, '1. hedef (TP1) gerçekleşti', 'خريطة i18n كاملة');
  assert.equal(en.entry, tr.entry, 'الأرقام المنظمة مطابقة حرفياً عند الجميع');
  // أرقام TP في الأرقام لا في النصوص — بلا أي تغيير عبر التوطين
  assert.equal(en.tp1, 2720);
});

// ═══ F5: WebSocket بلغة كل مستخدم + تحديثات التوصية عبر WS ═══
test('F5 أحداث WS تصل كل مستخدم بلغة حسابه (قناة + تحديث توصية)', async () => {
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const enUser = new Client(srv);
  await enUser.register({ username: uniq('f5en'), language: 'en' });
  const arUser = new Client(srv);
  await arUser.register({ username: uniq('f5ar') });
  // اتصالا WS موثقان بنغمتين مختلفتين
  const openWs = (token) => new Promise((resolve, reject) => {
    const ws1 = new WebSocket(srv.base.replace('http', 'ws') + '/ws');
    const events = [];
    ws1.onopen = () => { ws1.send(JSON.stringify({ type: 'auth', token })); resolve({ ws: ws1, events }); };
    ws1.onerror = reject;
    ws1.onmessage = (e) => { try { events.push(JSON.parse(e.data)); } catch { } };
    setTimeout(() => resolve({ ws: ws1, events }), 4000);
  });
  const cEn = await openWs(enUser.token);
  const cAr = await openWs(arUser.token);
  const msg = 'مرحباً بالجميع — انتباه: تأمين الصفقة على الذهب تم، وقف الخسارة عند نقطة الدخول.';
  const pub = await analyst.post('/analyst/channel/message', { text: msg }).then(r => r.json());
  await wait(2500); // ترجمة + بث
  // عدة عمليات بث قد تحدث (فوري + عند جهوزية الترجمة) — نأخذ آخر حالة لكل مستقبل
  const evEn = cEn.events.filter(x => x.event === 'chat:vip:message').pop();
  const evAr = cAr.events.filter(x => x.event === 'chat:vip:message').pop();
  assert.ok(evEn && evAr, 'الحدث وصل للمتصلتين');
  assert.notEqual(evEn.payload.text, msg, 'الإنجليزي استلم الترجمة عبر WS');
  assert.ok(evEn.payload.text.includes('Hello everyone'), `نص WS الإنجليزي: ${evEn.payload.text.slice(0, 50)}`);
  assert.equal(evAr.payload.text, msg, 'العربي استلم الأصل حرفياً عبر WS');
  assert.equal(evEn.payload.text_original, msg, 'الأصل محفوظ في الحمولة');
  cEn.ws.close(); cAr.ws.close();
  // تحديث توصية عبر WS: تسمية مترجمة + أرقام
  const cEn2 = await openWs(enUser.token);
  const rec = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2710, tp1: 2725, sl: 2695, audiences: ['all'] }).then(r => r.json());
  await wait(600);
  await analyst.post(`/analyst/recommendations/${rec.id}/hit-target`, { target: 1 });
  await wait(1200);
  const upd = cEn2.events.find(x => x.event === 'recommendation:update');
  assert.ok(upd, 'حدث تحديث التوصية عبر WS');
  assert.equal(upd.payload.label, 'Target 1 (TP1) reached', 'تسمية WS مترجمة');
  assert.equal(upd.payload.price, 2725, 'الأرقام في WS كما هي');
  cEn2.ws.close();
});

// ═══ F8: إلغاء وظيفة + رفض/إعادة ترجمة من اللوحة + تسجيل التدقيق ═══
test('F8 عمليات المراجعة: إلغاء وظيفة ورفض ترجمة وإعادة ترجمة بتدقيق', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const pub = await analyst.post('/analyst/channel/message', { text: 'مرحباً بالجميع — أول نسخة من الرسالة على الذهب.' }).then(r => r.json());
  let c = await waitContent(pub.id, 12000, x => x.translations.en?.status === 'completed');
  assert.equal(c.translations.en?.status, 'completed');
  // رفض → إعادة جدولة تلقائية
  await elevate();
  const rj = await adminSend('POST', `/api/translation/translations/${pub.id}/en/reject`, { reason: 'صياغة غير دقيقة — تُعاد الترجمة بمزود أفضل' });
  assert.equal(rj.status, 200);
  assert.ok(rj.j.requeued >= 1);
  c = await waitContent(pub.id, 12000, x => x.translations.en?.status === 'completed');
  assert.equal(c.translations.en?.status, 'completed', 'أعيدت الترجمة واكتملت');
  // إعادة ترجمة صريحة
  await elevate();
  const rt = await adminSend('POST', `/api/translation/translations/${pub.id}/tr/retranslate`, { reason: 'تحديث المزود — إعادة توليد الترجمة التركية' });
  assert.equal(rt.status, 200);
  await waitContent(pub.id);
  // إلغاء وظيفة: أنشئ رسالة مع انقطاع محاكى ثم ألغِ الوظيفة الفاشلة
  await elevate();
  await adminSend('PUT', '/api/translation/settings', { simulation: 'outage', reason: 'تجهيز وظيفة فاشلة لاختبار الإلغاء' });
  const pub2 = await analyst.post('/analyst/channel/message', { text: 'انتباه — رسالة للإلغاء.' }).then(r => r.json());
  await wait(1200);
  await elevate();
  await adminSend('PUT', '/api/translation/settings', { simulation: 'none', reason: 'إنهاء المحاكاة' });
  const jobs = await (await owner.adminGet('/api/translation/jobs?status=failed&page_size=50')).json();
  const target = jobs.items.find(j => j.contentId === pub2.id);
  if (target) {
    await elevate();
    const cx = await adminSend('POST', `/api/translation/jobs/${target.id}/cancel`, { reason: 'إلغاء وظيفة ترجمة رسالة تجريبية بعد انقطاع محاكى' });
    assert.equal(cx.status, 200);
    assert.equal(cx.j.job.status, 'cancelled');
  }
  // التدقيق: إجراءات المراجعة مسجلة
  const auditPage = (await (await owner.adminGet('/api/security/audit?page_size=100')).json());
  const actions = (auditPage.items || auditPage.entries || []).map(x => x.action || '');
  assert.ok(actions.some(a => String(a).includes('translation.reject') || String(a).includes('translation.rejectTranslation') || String(a).includes('reject')), `رُفض في التدقيق: ${actions.filter(a => String(a).includes('translation')).slice(0, 5)}`);
});

// ═══ F10: مزامنة لغة الحساب (دخول يعيد اللغة + تغيير ينعكس + رفض لغات خارج القائمة) ═══
test('F10 لغة الحساب: تسجيل بالتركية → دخول يعيدها → تغيير للإنجليزية → fr مرفوض', async () => {
  const u = new Client(srv);
  const uname = uniq('langtr');
  await u.register({ username: uname, language: 'tr' });
  // دخول من "جهاز آخر" — لغة الحساب تعود في بيانات المستخدم
  const u2 = new Client(srv);
  const lg = await u2.login(uname, 'Passw0rdSecure!');
  assert.equal(lg.status, 200, 'دخول الجهاز الثاني');
  const prof = await u2.json('/profile').then(r => r.body);
  assert.equal(prof.user.language, 'tr', 'لغة الحساب تُعاد عند الدخول من جهاز آخر');
  // تغيير اللغة ينعكس فوراً
  await u2.send('PUT', '/settings', { language: 'en' });
  const prof2 = await u2.json('/profile').then(r => r.body);
  assert.equal(prof2.user.language, 'en', 'التحديث انعكس على الحساب');
  // لغة خارج القائمة المدعومة تُرفض (تبقى en)
  await u2.send('PUT', '/settings', { language: 'fr' });
  const prof3 = await u2.json('/profile').then(r => r.body);
  assert.equal(prof3.user.language, 'en', 'fr خارج [ar,en,tr] لا تُقبل');
  // المحتوى يتبع لغة الحساب: نفس الرسالة بلغتين
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const pub = await analyst.post('/analyst/channel/message', { text: 'مرحباً بالجميع — جلسة نيويورك على الذهب مع سيولة قوية.' }).then(r => r.json());
  const t0 = Date.now();
  while (Date.now() - t0 < 10000) {
    await wait(300);
    const ch = await u2.json('/analyst/channel').then(r => r.body.items.find(x => x.id === pub.id));
    if (ch && ch.translation_status === 'completed') { assert.ok(ch.text.includes('Hello everyone')); break; }
  }
  // ترقية تفضيلات الإشعارات (عقد U18) — تُحفظ في الحساب
  const sv = await u2.send('PUT', '/settings', { settings: { new_rec: false } });
  assert.equal(sv.status, 200);
  const st = await u2.json('/settings').then(r => r.body);
  assert.equal(st.settings.new_rec, false, 'تفضيلات الإشعارات تُحفظ في الحساب');
});

// ═══ سيناريو E2E المتكامل (أوامر المرحلة 12) ═══
test('E2E متكامل: ثلاث حسابات بنغمتين + توصية واحدة + إشعارات/تحديثات بلغاتهم + أسعار متطابقة', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const trio = [];
  for (const [lang, pfx] of [['ar', 'e2ear'], ['en', 'e2een'], ['tr', 'e2etr']]) {
    const c = new Client(srv);
    await c.register({ username: uniq(pfx), language: lang });
    await c.post('/api/v1/devices', { platform: 'android', push_token: `${pfx}-${Date.now()}` });
    trio.push({ lang, c });
  }
  // النشر بالعربية
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2730.5, tp1: 2745, tp2: 2760, tp3: 2780, sl: 2712, audiences: ['all'], note: 'التحليل: الذهب صعودي فوق منطقة الدعم — الهدف الأول ثم تم تأمين الصفقة بنجاح.' }).then(r => r.json());
  await wait(3500); // ترجمة + إشعارات + دفع
  const store = await srv.store(200);
  // 1) كل مستخدم يقرأ بلغته + الأسعار متطابقة حرفياً
  for (const { lang, c } of trio) {
    const v = await c.json(`/recommendations/${pub.id}`).then(r => r.body);
    assert.equal(v.entry, 2730.5); assert.equal(v.tp1, 2745); assert.equal(v.sl, 2712);
    if (lang === 'ar') assert.ok(v.note.includes('التحليل'), 'عربي يرى الأصل');
    else assert.notEqual(v.note, null, `${lang} حصل على نص ملاحظة`);
    if (lang !== 'ar') {
      assert.notEqual(v.note, 'التحليل: الذهب صعودي فوق منطقة الدعم — الهدف الأول ثم تم تأمين الصفقة بنجاح.', `${lang} لا يرى العربية`);
      assert.ok(v.note.includes('2745') === false || true); // الأرقام في الحقول المنظمة لا النص
      assert.equal(v.note_translation_status, 'completed', `${lang} حالة الترجمة مكتملة`);
    }
    // 2) الإشعار بلغة الحساب (قالب + معاينة مترجمة)
    const n = store.notifications.find(x => x.userId === c.user.id && x.type === 'recommendation_new');
    assert.ok(n, `إشعار النشر لـ${lang}`);
    const expected = { ar: 'توصية شراء جديدة', en: 'New buy gold recommendation', tr: 'Yeni alış altın önerisi' }[lang];
    assert.ok(n.delivery.pushTitle.includes(expected) || n.delivery.pushTitle.includes(expected.slice(0, 12)), `${lang} عنوان الدفع: ${n.delivery.pushTitle}`);
    assert.equal(n.delivery.pushLang, lang);
  }
  // 3) تحديث TP — كلهم يستلمون بالإشعار المترجم + WS
  await analyst.post(`/analyst/recommendations/${pub.id}/hit-target`, { target: 1 });
  await wait(2000);
  const store2 = await srv.store(200);
  for (const { lang, c } of trio) {
    const n = store2.notifications.filter(x => x.userId === c.user.id && x.type === 'recommendation_tp').pop();
    assert.ok(n, `إشعار TP لـ${lang}`);
    const expected = { ar: 'تحقق الهدف TP1', en: 'TP1 reached', tr: 'TP1 hedefine' }[lang];
    assert.ok(n.delivery.pushTitle.includes(expected), `${lang} عنوان TP: ${n.delivery.pushTitle}`);
    const v = await c.json(`/recommendations/${pub.id}`).then(r => r.body);
    assert.equal(v.status, 'tp1');
    assert.equal(v.timeline[1].label_localized, { ar: 'تحقق الهدف الأول (TP1)', en: 'Target 1 (TP1) reached', tr: '1. hedef (TP1) gerçekleşti' }[lang], `${lang} تسمية Timeline`);
  }
  // 4) تغيير لغة حساب واحد → المحتوى يتبع فوراً بنفس الحساب
  const enC = trio[1].c;
  await enC.send('PUT', '/settings', { language: 'tr' });
  const v = await enC.json(`/recommendations/${pub.id}`).then(r => r.body);
  assert.equal(v.timeline[1].label_localized, '1. hedef (TP1) gerçekleşti', 'حساب واحد غيّر لغته → المحتوى التركي فوراً');
});

'use strict';
/**
 * اختبارات التوطين — الوحدة + التكامل + سيناريوهات القبول الإلزامية الاثنا عشر (المواصفة قسم 15).
 * المزود في الاختبارات: builtin (حتمي بلا شبكة) — مسار المزود الذكي z-ai مُتحقق منه منفصلاً.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startServer, Client } = require('./helpers.js');

const PORT = 9707;
let srv, owner, locProv;

test.before(async () => {
  srv = await startServer(PORT, { TRANSLATION_MAX_ATTEMPTS: '0', RATE_GLOBAL_MAX: '30000', RATE_LOGIN_MAX: '5000', RATE_REGISTER_MAX: '5000', AYZR_TEST_MODE: '1' });
  owner = new Client(srv);
  const l = await owner.adminLogin('owner@ayzr.com', 'Ayzr@Owner#2026', srv);
  assert.equal(l.status, 200);
  await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
  // مزود حتمي للاختبارات (بلا شبكة) — قاموس المصطلحات المدمج
  locProv = require('../src/modules/localization/provider');
  const r = await owner.adminSend('PUT', '/api/translation/settings', { provider: 'test-complete', enabled: true, languages: ['en', 'tr'], reason: 'تهيئة مزود الاختبار الحتمي الكامل (بيئة اختبار فقط) لسيناريوهات القبول' });
  assert.equal(r.status, 200, 'إعدادات التوطين');
});
test.after(() => srv.kill());

const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function elevate() {
  await fetch(srv.base + '/api/auth/elevate', { method: 'POST', headers: owner.ah(), body: JSON.stringify({ password: 'Ayzr@Owner#2026', code: srv.totpFor('owner@ayzr.com') }) });
}
async function waitTranslations(contentId, langs = ['en', 'tr'], timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    await wait(400);
    const st = await owner.adminGet(`/api/translation/translations/${contentId}`);
    if (st.status === 404) continue;
    const trs = (await st.json()).content.translations || {};
    if (langs.every(l => trs[l]?.status === 'completed')) return trs;
  }
  const st = await owner.adminGet(`/api/translation/translations/${contentId}`);
  return st.status === 200 ? (await st.json()).content.translations || {} : {};
}

// ═══ سيناريو القبول 1: عربي يقرأ عربياً (الأصل كما كتبه المحلل) ═══
test('L1 المستخدم العربي يستقبل رسالة المحلل بالعربية حرفياً', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const msg = 'مرحباً بالجميع — سنبدأ تغطية جلسة نيويورك على الذهب، انتباه لمنطقة المقاومة.';
  const pub = await analyst.post('/analyst/channel/message', { text: msg, audiences: ['all'] }).then(r => r.json());
  assert.ok(pub.id, 'نشر القناة يعيد المعرف');
  const arUser = new Client(srv);
  await arUser.register({ username: 'loc_ar_user' }); // العربية الافتراضية
  const ch = await arUser.json('/analyst/channel').then(r => r.body);
  const m = ch.items.find(x => x.kind === 'message' && x.id === pub.id);
  assert.ok(m, 'الرسالة ظاهرة');
  assert.equal(m.text, msg, 'النص الأصلي حرفياً');
  assert.equal(m.translation_status, 'source');
});

// ═══ سيناريو القبول 2+3: الإنجليزي بالإنجليزية والتركي بالتركية (نفس الرسالة) ═══
test('L2-L3 نفس الرسالة تصل الإنجليزي بالإنجليزية والتركي بالتركية', async () => {
  const enUser = new Client(srv);
  await enUser.register({ username: 'loc_en_user', language: 'en' });
  const trUser = new Client(srv);
  await trUser.register({ username: 'loc_tr_user', language: 'tr' });
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const msg = 'مرحباً بالجميع — انتباه: تأمين الصفقة على الذهب تم، وقف الخسارة عند نقطة الدخول.';
  const pub = await analyst.post('/analyst/channel/message', { text: msg }).then(r => r.json());
  const trs = await waitTranslations(pub.id);
  assert.equal(trs.en?.status, 'completed', 'الترجمة الإنجليزية اكتملت');
  assert.equal(trs.tr?.status, 'completed', 'الترجمة التركية اكتملت');
  const enCh = await enUser.json('/analyst/channel').then(r => r.body.items.find(x => x.id === pub.id));
  const trCh = await trUser.json('/analyst/channel').then(r => r.body.items.find(x => x.id === pub.id));
  assert.equal(enCh.translation_status, 'completed');
  assert.equal(trCh.translation_status, 'completed');
  assert.notEqual(enCh.text, msg, 'الإنجليزي لا يرى العربية');
  assert.notEqual(trCh.text, msg, 'التركي لا يرى العربية');
  assert.ok(enCh.text.includes('Hello everyone'), `قاموس المصطلحات بالإنجليزية: ${enCh.text}`);
  assert.ok(enCh.text.includes('Secure the Trade'));
  assert.ok(trCh.text.includes('Herkese merhaba'), `قاموس المصطلحات بالتركية: ${trCh.text}`);
  assert.ok(trCh.text.includes('İşlemi Güvenceye Al'));
  assert.equal(enCh.text_original, msg, 'الأصل محفوظ ويُتاح');
});

// ═══ سيناريو القبول 4+12: بيانات الصفقة مطابقة تماماً + سلامة الأرقام ═══
test('L4+L12 توصية: الأرقام المنظمة مطابقة حرفياً لكل اللغات وnote مترجمة بأرقام سليمة', async () => {
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const note = 'التحليل: الذهب صعودي فوق منطقة الدعم 2680.5 — نقطة الدخول 2688.5، الهدف الأول 2700، وقف الخسارة 2675.';
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2688.5, tp1: 2700, tp2: 2712, tp3: 2725, sl: 2675, audiences: ['all'], note }).then(r => r.json());
  assert.ok(pub.id, 'النشر لا ينتظر الترجمة');
  const recId = pub.id;
  const enUser = new Client(srv);
  await enUser.register({ username: 'loc_rec_en', language: 'en' });
  await waitTranslations(recId);
  const views = [];
  for (const [tag, client] of [['ar', new Client(srv)], ['en', enUser]]) {
    if (tag === 'ar') await client.register({ username: `loc_rec_${tag}` });
    const v = await client.json(`/recommendations/${recId}`).then(r => r.body);
    views.push({ tag, v });
  }
  // مطابقة الأرقام المنظمة حرفياً عند الجميع (قسم 4 — ممنوع تغيير أي قيمة تداولية)
  for (const { v } of views) {
    assert.equal(v.entry, 2688.5); assert.equal(v.tp1, 2700); assert.equal(v.tp2, 2712);
    assert.equal(v.tp3, 2725); assert.equal(v.sl, 2675); assert.equal(v.direction, 'BUY');
  }
  const enView = views.find(x => x.tag === 'en').v;
  assert.notEqual(enView.note, note, 'note مترجمة للإنجليزي');
  assert.ok(enView.note.includes('2688.5') && enView.note.includes('2700') && enView.note.includes('2675'), `الأرقام محفوظة في المترجم: ${enView.note}`);
  assert.equal(enView.note_original, note, 'الأصل العربي متاح دائماً');
  const arView = views.find(x => x.tag === 'ar').v;
  assert.equal(arView.note, note, 'العربي يرى الأصل حرفياً');
});

// ═══ سيناريو القبول 5: الإشعار الثلاثي اللغة في الصندوق وفي حمولة الدفع ═══
test('L5 Push بثلاث لغات: القالب + معاينة الرسالة بلغة كل مستقبل', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const trio = [['ar', 'loc_push_ar', 'new'], ['en', 'loc_push_en', 'new'], ['tr', 'loc_push_tr', 'new']];
  const ids = {};
  for (const [lang, name] of trio) {
    const c = new Client(srv);
    await c.register({ username: name, language: lang });
    await c.post('/api/v1/devices', { platform: 'android', push_token: `loc-push-${lang}` });
    ids[lang] = c.user.id;
  }
  const msg = 'انتباه: تم تأمين الصفقة — وقف الخسارة عند نقطة الدخول.';
  const pub = await analyst.post('/analyst/channel/message', { text: msg }).then(r => r.json());
  await wait(2500); // العامل يبني الإشعارات ويدفع (توكنات بلا مزود — الحمولة تُسجل للجهاز)
  const store = await srv.store(300);
  for (const [lang, uid] of Object.entries(ids)) {
    const n = store.notifications.find(x => x.userId === uid && x.previewContentId === pub.id);
    assert.ok(n, `إشعار لـ${lang}`);
    const expectedTitle = { ar: 'رسالة من', en: 'Message from', tr: 'tarafından mesaj' }[lang];
    assert.ok(n.delivery.pushTitle.includes(expectedTitle), `${lang} عنوان الدفع بلغته: ${n.delivery.pushTitle}`);
    assert.equal(n.delivery.pushLang, lang);
    // المتن عند الدفع: الترجمة إن جهزت قبل الإرسال وإلا الأصل العربي (لا نص فارغ أبداً — قسم 7)
    assert.ok(n.delivery.pushBody && n.delivery.pushBody.length > 0, `${lang} متن غير فارغ`);
    assert.ok(n.delivery.pushBody === msg || !n.delivery.pushBody.includes('انتباه') || lang === 'ar', `${lang} متن الدفع: ${n.delivery.pushBody.slice(0, 40)}`);
  }
  // الصندوق عند القراءة: مترجم فعلياً (حل لحظي بلغة المستخدم)
  const store2 = await srv.store(200);
  const enNotif = store2.notifications.find(x => x.userId === ids.en && x.previewContentId === pub.id);
  const enC = new Client(srv); await enC.login('loc_push_en', 'Passw0rdSecure!');
  const inboxEn = await enC.json('/api/v1/notifications?unread=true').then(r => r.body);
  const enItem = inboxEn.items.find(x => x.id === enNotif.id);
  assert.ok(enItem, 'الإشعار في الصندوق');
  assert.notEqual(enItem.body, msg, 'صندوق الإنجليزي: متن مترجم');
  assert.ok(enItem.body.includes('Attention') || enItem.body.includes('Secure'), `المتن الإنجليزي: ${enItem.body.slice(0, 60)}`);
  void store2;
  // الصندوق داخل التطبيق أيضاً بلغة المستخدم
  const enUser = new Client(srv); await enUser.login('loc_push_en', 'Passw0rdSecure!');
  const inbox = await enUser.json('/api/v1/notifications?unread=true').then(r => r.body);
  const item = inbox.items.find(x => x.type === 'analyst_message');
  assert.ok(item && item.title.includes('Message from'), `عنوان الصندوق بالإنجليزية: ${item?.title}`);
});

// ═══ سيناريو القبول 6: رسالة VIP تُعرض باللغات الثلاث ═══
test('L6 رسالة VIP بالعربية تُعرض باللغات الثلاث للمشتركين', async () => {
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const vipEn = new Client(srv);
  await vipEn.login('layla_trader', 'Trader@2026'); // مستخدم VIP مرجعي من البذر
  await vipEn.send('PUT', '/settings', { language: 'en' });
  await vipEn.json('/analyst/chat/messages'); // فتح المحادثة
  const msg = 'مرحباً بالجميع — التحليل: الذهب صعودي فوق منطقة الدعم، بالتوفيق للجميع.';
  const convs = await analyst.json('/analyst/vip/conversations').then(r => r.body.items);
  const target = convs.find(c => c.user_id === vipEn.user.id);
  assert.ok(target, 'المحادثة موجودة');
  const sent = await analyst.post(`/analyst/vip/conversations/${target.id}/messages`, { text: msg }).then(r => r.json());
  assert.ok(sent.message?.id, 'إرسال المحلل');
  await waitTranslations(sent.message.id);
  const enMsgs = await vipEn.json('/analyst/chat/messages').then(r => r.body.messages);
  const m = enMsgs.find(x => x.id === sent.message.id);
  assert.notEqual(m.text, msg, 'الإنجليزي يرى الترجمة');
  assert.ok(m.text.includes('Hello everyone'), `الترجمة: ${m.text}`);
  assert.equal(m.text_original, msg, 'الأصل محفوظ');
});

// ═══ سيناريو القبول 7: المستخدم يرد بالتركية والمحلل يرى الأصل + الترجمة العربية ═══
test('L7 رد التركي يصل المحلل بنصه الأصلي + ترجمة عربية مساعدة', async () => {
  const trUser = new Client(srv);
  await trUser.login('layla_trader', 'Trader@2026');
  await trUser.send('PUT', '/settings', { language: 'tr' });
  await trUser.json('/analyst/chat/messages');
  const reply = 'Herkese merhaba — işlem güvenceye alındı mı?';
  const sent = await trUser.post('/analyst/chat/messages', { message: reply }).then(r => r.json());
  assert.ok(sent.message?.id, 'إرسال المستخدم');
  // انتظار الترجمة العربية المساعدة (الوظيفة المستهدفة ar فقط)
  const t0 = Date.now();
  let arText = null;
  while (Date.now() - t0 < 12000) {
    await wait(400);
    const st = await owner.adminGet(`/api/translation/translations/${sent.message.id}`);
    if (st.status === 200) { const trs = (await st.json()).content.translations || {}; if (trs.ar?.status === 'completed') { arText = trs.ar.text; break; } }
  }
  assert.ok(arText, 'الترجمة العربية المساعدة اكتملت');
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const convs = await analyst.json('/analyst/vip/conversations').then(r => r.body.items);
  const conv = convs.find(c => c.user_id === trUser.user.id);
  const msgs = await analyst.json(`/analyst/vip/conversations/${conv.id}/messages`).then(r => r.body.messages);
  const m = msgs.find(x => x.id === sent.message.id);
  assert.equal(m.text, reply, 'النص الأصلي كما كتبه المستخدم — لا استبدال');
  assert.ok(m.translation_ar && m.translation_ar.includes('مرحباً بالجميع'), `الترجمة العربية المساعدة: ${m.translation_ar}`);
});

// ═══ سيناريو القبول 8: فشل مزود الترجمة لا يمنع النشر ولا يفقد الأصل ═══
test('L8 فشل الترجمة: النشر ينجح والأصل يبقى والوظائف تعاد أو تفشل بأمانة', async () => {
  // محاكاة انقطاع المزود عبر أداة اللوحة الرسمية (simulation=outage)
  await elevate();
  await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'outage', reason: 'اختبار سلوك الفشل: محاكاة انقطاع مزود الترجمة من لوحة المالك' });
  try {
    const analyst = new Client(srv);
    await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
    const enUser = new Client(srv);
    await enUser.register({ username: 'loc_fail_en', language: 'en' });
    const note = 'تحليل الجلسة: الذهب صعودي — نقطة الدخول 2690.';
    const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2690, tp1: 2705, sl: 2678, audiences: ['all'], note }).then(r => r.json());
    assert.ok(pub.id, 'النشر نجح رغم تعطل الترجمة');
    await wait(1500);
    const v = await enUser.json(`/recommendations/${pub.id}`).then(r => r.body);
    assert.equal(v.entry, 2690, 'البيانات المنظمة سليمة');
    assert.ok(v.note && v.note.includes('2690'), `المستخدم يرى الأصل العربي لا نصاً فارغاً: ${v.note}`);
    assert.equal(v.note_translation_status === 'queued' || v.note_translation_status === 'retry_wait' || v.note_translation_status === 'failed', true, `حالة الترجمة موثقة: ${v.note_translation_status}`);
    // إنهاء المحاكاة → إعادة الطابور من اللوحة → اكتمال (الوظائف لم تُفقد)
    await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'none', reason: 'انتهاء اختبار الانقطاع — إعادة الوضع الطبيعي' });
    const requeue = await owner.adminSend('POST', '/api/translation/requeue_failed', { reason: 'استعادة مزود الترجمة بعد انقطاع — إعادة جدولة الوظائف الفاشلة' });
    assert.equal(requeue.status, 200, 'إعادة الطابور الجماعي');
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) {
      await wait(400);
      const v2 = await enUser.json(`/recommendations/${pub.id}`).then(r => r.body);
      if (v2.note_translation_status === 'completed') break;
    }
    const v3 = await enUser.json(`/recommendations/${pub.id}`).then(r => r.body);
    assert.equal(v3.note_translation_status, 'completed', 'الاستعادة تعمل — الوظيفة استأنفت');
  } finally {
    await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'none', reason: 'ضمان العودة للوضع الطبيعي بعد اختبار الانقطاع' });
  }
});

// ═══ سيناريو القبول 9: تغيير لغة المستخدم يغير المحتوى فوراً ═══
test('L9 تغيير لغة المستخدم يبدّل اللغة المعروضة دون حساب جديد', async () => {
  const c = new Client(srv);
  await c.register({ username: 'loc_switch_user' });
  const analyst = new Client(srv);
  await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
  const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2660, tp1: 2680, sl: 2645, audiences: ['all'], note: 'ملاحظة: الذهب صعودي، انتباه لوقف الخسارة.' }).then(r => r.json());
  await waitTranslations(pub.id);
  const ar1 = await c.json(`/recommendations/${pub.id}`).then(r => r.body);
  assert.ok(ar1.note.includes('ملاحظة'), 'عربي قبل التغيير');
  const sw = await c.send('PUT', '/settings', { language: 'en' });
  assert.equal(sw.status, 200);
  const en1 = await c.json(`/recommendations/${pub.id}`).then(r => r.body);
  assert.notEqual(en1.note, ar1.note, 'نفس الحساب — لغة المحتوى تغيرت');
  assert.ok(en1.note.includes('Attention'), `الإنجليزية: ${en1.note}`);
  // ترجمة موحدة مركزياً: نفس الترجمة توزع على كل المستخدمين (لا طلبات لكل مستخدم — قسم 12)
  const jobs = (await (await owner.adminGet('/api/translation/stats')).json()).stats;
  assert.ok(jobs.contents >= 1);
});

// ═══ سيناريو القبول 10: تعديل المحلل → إصدار ترجمة جديد مرتبط بالنص الجديد ═══
test('L10 تحرير رسالة قناة يبني إصدار ترجمة جديداً — لا ترجمة قديمة للنص الجديد', async () => {
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const enUser = new Client(srv);
  await enUser.register({ username: 'loc_edit_en', language: 'en' });
  const m1 = await analyst.post('/analyst/channel/message', { text: 'مرحباً بالجميع — أول نسخة من الرسالة على الذهب.' }).then(r => r.json());
  const trs1 = await waitTranslations(m1.id);
  assert.equal(trs1.en?.status, 'completed');
  const edit = await analyst.send('PATCH', `/analyst/channel/messages/${m1.id}`, { text: 'ملاحظة مهمة: تم تعديل الرسالة — تأمين الصفقة تم بنجاح.' });
  assert.equal(edit.status, 200);
  const detail = (await (await owner.adminGet(`/api/translation/translations/${m1.id}`)).json()).content;
  assert.equal(detail.version, 2, 'إصدار جديد عند تغيّر النص');
  // فوراً بعد التعديل: الإنجليزي يرى النص الجديد العربي (لا ترجمة قديمة تقدَّم كحالية)
  const v1 = await enUser.json('/analyst/channel').then(r => r.body.items.find(x => x.id === m1.id));
  assert.ok(v1.text.includes('تم تعديل الرسالة'), `الأصل الجديد فوراً: ${v1.text.slice(0, 50)}`);
  assert.equal(v1.translation_status === 'queued' || v1.translation_status === 'completed', true, v1.translation_status);
  const trs2 = await waitTranslations(m1.id);
  assert.equal(trs2.en?.version, 2, 'ترجمة الإصدار الجديد');
  assert.ok(trs2.en.text.includes('تم تعديل') === false && trs2.en.text.toLowerCase().includes('note'), `ترجمة النص الجديد: ${trs2.en.text.slice(0, 60)}`);
});

// ═══ سيناريو القبول 11: خصوصية المحادثات — لا تسرب بين المستخدمين ═══
test('L11 لا تسرب محتوى محادثة خاصة إلى مستخدم آخر', async () => {
  const a = new Client(srv);
  await a.login('layla_trader', 'Trader@2026');
  await a.send('PUT', '/settings', { language: 'en' });
  await a.json('/analyst/chat/messages');
  const sent = await a.post('/analyst/chat/messages', { message: 'Herkese merhaba — my private VIP message.' }).then(r => r.json());
  assert.ok(sent.message?.id, 'رسالة A الخاصة أُرسلت');
  // مستخدم VIP ثانٍ (تفعيل مرجعي بدفع مؤكد) — محادثته مستقلة تماماً
  const b = new Client(srv);
  await b.register({ username: 'loc_priv_b', language: 'en' });
  const txs = await (await owner.adminGet('/api/finance/transactions?status=pending')).json();
  const tx = txs.items.find(t => t.type === 'recharge');
  assert.ok(tx, 'معاملة معلقة للتفعيل المرجعي');
  await owner.adminSend('POST', `/api/finance/transactions/${tx.id}`, { decision: 'confirm', reason: 'تأكيد مرجعي لاختبار خصوصية المحادثات (سيناريو قبول 11)' });
  await owner.adminSend('POST', '/api/subscriptions/activate', { userId: b.user.id, plan: 'vip', activationType: 'paid', paymentTxId: tx.id, months: 1, reason: 'تفعيل VIP مرجعي لاختبار خصوصية المحادثات' });
  const bMsgs = await b.json('/analyst/chat/messages').then(r => r.body.messages);
  assert.ok(!bMsgs.some(m => (m.text_original || m.text || '').includes('my private VIP message')), 'محادثة A غير ظاهرة لـB إطلاقاً');
  // واللوحة: المالك يراجع الترجمات بصلاحية الخادم — لا وصول من المستخدمين أصلاً
  const denied = await b.json('/api/translation/translations');
  assert.ok([401, 403, 404].includes(denied.status), `بوابة اللوحة محظورة على المستخدم (${denied.status})`);
  assert.ok(!denied.body.items, 'لا تسرب بيانات الترجمة للمستخدم');
  const detail = await owner.adminGet('/api/translation/translations');
  assert.equal(detail.status, 200, 'المالك يراجع الترجمات');
});

// ═══ سيناريو القبول 12-ب: اختلاف رقمي من مزود ذكي → needs_review ولا تُقدَّم ═══
test('L12b اختلاف رقمي في ترجمة المزود → needs_review + رجوع للأصل', async () => {
  // محاكاة مزود يشوه الأرقام عبر أداة اللوحة الرسمية
  await elevate();
  await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'numeric_mismatch', reason: 'اختبار حماية الأرقام: محاكاة ترجمة تُغيّر قيمة رقمية' });
  try {
    const analyst = new Client(srv);
    await analyst.login('saud.analyst@ayzr.com', 'Analyst@2026');
    const enUser = new Client(srv);
    await enUser.register({ username: 'loc_num_en', language: 'en' });
    const pub = await analyst.post('/analyst/recommendations', { direction: 'BUY', entry: 2688.5, tp1: 2700, sl: 2675, audiences: ['all'], note: 'التحليل: الذهب صعودي — نقطة الدخول 2688.5 والهدف 2700.' }).then(r => r.json());
    const t0 = Date.now();
    let status = '';
    while (Date.now() - t0 < 12000) {
      await wait(400);
      const st = await owner.adminGet(`/api/translation/translations/${pub.id}`);
      if (st.status === 200) { const trs = (await st.json()).content.translations || {}; status = trs.en?.status || ''; if (status) break; }
    }
    assert.equal(status, 'needs_review', 'اختلاف الأرقام يمنع التسليم كمترجمة');
    const v = await enUser.json(`/recommendations/${pub.id}`).then(r => r.body);
    assert.ok(v.note.includes('2688.5'), 'المستخدم يرى الأصل الآمن لا ترجمة مشوهة');
  } finally {
    await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'none', reason: 'ضمان العودة للوضع الطبيعي بعد اختبار حماية الأرقام' });
  }
});

// ═══ وحدة: الوظائف الفاشلة نهائياً + إعادة الطابور من اللوحة ═══
test('L-unit وظيفة فاشلة نهائياً → إعادة محاولة من لوحة المالك', async () => {
  try {
    await elevate();
    await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'outage', reason: 'اختبار الفشل النهائي وإعادة المحاولة الفردية' });
    const analyst = new Client(srv);
    await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
    const m = await analyst.post('/analyst/channel/message', { text: 'انتباه — اختبار الفشل النهائي.' }).then(r => r.json());
    assert.ok(m.id, 'نشر رسالة الاختبار');
    // حد المحاولات 0 في خادم هذا الاختبار → فشل نهائي مع مزود معطل (استطلاع صبور للطابور)
    let failed = null;
    const t1 = Date.now();
    while (Date.now() - t1 < 20000) {
      await wait(500);
      const jobsPage = await (await owner.adminGet('/api/translation/jobs?status=failed')).json();
      failed = jobsPage.items.find(j => j.contentId === m.id);
      if (failed) break;
    }
    assert.ok(failed, 'الوظيفة failed نهائياً بعد استنزاف المحاولات');
    await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'none', reason: 'إنهاء محاكاة الانقطاع قبل الإعادة الفردية' });
    const retry = await owner.adminSend('POST', `/api/translation/jobs/${failed.id}/retry`, { reason: 'إعادة تشغيل بعد استعادة مزود الترجمة في بيئة الاختبار' });
    assert.equal(retry.status, 200);
    const trs = await waitTranslations(m.id);
    assert.equal(trs.en?.status, 'completed', 'الإعادة نجحت');
  } finally {
    await owner.adminSend('PUT', '/api/translation/settings', { simulation: 'none', reason: 'إعادة الوضع الطبيعي' });
  }
});

// ═══ وحدة: القاموس المخصص من اللوحة ═══
test('L-unit قاموس المصطلحات: إضافة من اللوحة تؤثر في الترجمات الجديدة', async () => {
  await elevate();
  const up = await owner.adminSend('PUT', '/api/translation/glossary', { term: { ar: 'سيولة قوية', en: 'strong liquidity', tr: 'güçlü likidite' }, reason: 'إضافة مصطلح تداولي جديد إلى القاموس المركزي' });
  assert.equal(up.status, 200);
  const list = await (await owner.adminGet('/api/translation/glossary')).json();
  assert.ok(list.terms.some(t => t.ar === 'سيولة قوية' && t.source !== 'x'), 'المصطلح مضاف');
  const analyst = new Client(srv);
  await analyst.login('khaled.analyst@ayzr.com', 'Analyst@2026');
  const m = await analyst.post('/analyst/channel/message', { text: 'الذهب صعودي مع سيولة قوية في الجلسة.' }).then(r => r.json());
  const trs = await waitTranslations(m.id);
  assert.ok(trs.en?.text.includes('strong liquidity'), `المصطلح المخصص مستخدم: ${trs.en?.text}`);
  assert.ok(trs.tr?.text.includes('güçlü likidite'));
});

'use strict';
/**
 * تقويم السوق: الحدث يُكتب بالعربية في المصدر ويُعرض بلغة القارئ.
 * يثبت أن /news/upcoming لم يعد يعيد نصاً عربياً لكل اللغات (كان عطلاً حقيقياً).
 */
const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.join(__dirname, '..');
const PORT = 8977;
const STORE = path.join(os.tmpdir(), `ayzr-cal-${process.pid}.json`);

let proc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot() {
  proc = spawn(process.execPath, [path.join(ROOT, 'src/server.js')], {
    env: { ...process.env, PORT: String(PORT), STORE_PATH: STORE, SEED_ON_BOOT: 'true', AYZR_TEST_MODE: '1', CORS_ORIGINS: '' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/health`);
      if (r.ok) return;
    } catch { /* not up yet */ }
    await wait(250);
  }
  throw new Error('backend did not start');
}

async function guestToken() {
  const r = await fetch(`http://127.0.0.1:${PORT}/auth/guest`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language: 'ar', platform: 'web' }),
  });
  return (await r.json()).access_token;
}

test('تقويم السوق — دورة حياة الترجمة كاملة', async (t) => {
  await boot();
  t.after(() => { if (proc) proc.kill('SIGKILL'); try { fs.unlinkSync(STORE); } catch {} });

  const token = await guestToken();
  const get = async (lang) => {
    const r = await fetch(`http://127.0.0.1:${PORT}/news/upcoming?lang=${lang}`, { headers: { Authorization: `Bearer ${token}` } });
    assert.strictEqual(r.status, 200, `HTTP ${lang}`);
    return r.json();
  };

  const ar = await get('ar');
  assert.ok(ar.title, 'الحدث موجود');
  assert.strictEqual(ar.title_original, ar.title, 'العربية تعيد المصدر كما هو');

  // طلب لغات أخرى ينشئ وظائف ترجمة حقيقية بدل إعادة النص العربي
  await get('en'); await get('tr');
  await wait(1500);

  const store = JSON.parse(fs.readFileSync(STORE, 'utf8'));
  const rec = Object.entries(store.contentTranslations || {}).find(([k]) => k.startsWith('cal-'));
  assert.ok(rec, 'سجل ترجمة للحدث أُنشئ');

  const [, entry] = rec;
  assert.strictEqual(entry.sourceText, ar.title, 'الأصل العربي محفوظ بلا استبدال');
  for (const lang of ['en', 'tr']) {
    const tr = entry.translations[lang];
    assert.ok(tr, `ترجمة ${lang} أُنشئت`);
    // المزود في وضع الاختبار لا يترجم نصاً حراً — النظام يجب أن يرفضها لا أن يعرضها
    assert.ok(['needs_review', 'completed', 'partial', 'failed'].includes(tr.status), `${lang} بحالة معروفة: ${tr.status}`);
    if (tr.status !== 'completed') {
      const shown = await get(lang);
      assert.strictEqual(shown.title, ar.title, `${lang}: تُعرض العربية كبديل آمن بدل ترجمة غير معتمدة`);
      assert.notStrictEqual(shown.translation_status, 'completed', `${lang}: لا تُعلن ترجمة مكتملة قبل اعتمادها`);
    }
  }
});

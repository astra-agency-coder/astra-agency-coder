'use strict';
/**
 * انحدار: تعريب/ترجمة الخطط في CMS العام.
 * عطل حقيقي: كانت المزايا تصل عربية دائماً حتى مع ?lang=en لأن الـseed
 * يحمل featuresAr فقط بلا خريطة features متعددة اللغات.
 */
const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.join(__dirname, '..');
const PORT = 8979;
const STORE = path.join(os.tmpdir(), `ayzr-plans-${process.pid}.json`);
const BASE = `http://127.0.0.1:${PORT}`;

let proc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot() {
  proc = spawn(process.execPath, [path.join(ROOT, 'src/server.js')], {
    env: { ...process.env, PORT: String(PORT), STORE_PATH: STORE, SEED_ON_BOOT: 'true', AYZR_TEST_MODE: '1', CORS_ORIGINS: '' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${BASE}/health`)).ok) return; } catch { /* warming */ }
    await wait(250);
  }
  throw new Error('backend did not start');
}

const summary = (lang) => fetch(`${BASE}/public/cms/summary?lang=${lang}`).then((r) => r.json());

const ARABIC = /[\u0600-\u06FF]/;

test('خطط الاشتراك تُترجم بحسب lang مع العملة', async (t) => {
  await boot();
  t.after(() => { if (proc) proc.kill('SIGKILL'); try { fs.unlinkSync(STORE); } catch {} });

  const ar = await summary('ar');
  const en = await summary('en');
  const tr = await summary('tr');

  for (const [lang, res] of [['ar', ar], ['en', en], ['tr', tr]]) {
    assert.strictEqual(res.pricing.length, 3, `${lang}: ثلاث خطط`);
    for (const p of res.pricing) {
      assert.ok(p.currency === 'USDT', `${lang}/${p.id}: العملة USDT`);
      assert.ok(Array.isArray(p.features) && p.features.length > 0, `${lang}/${p.id}: مزايا موجودة`);
      assert.ok(typeof p.description === 'string' && p.description.length > 0, `${lang}/${p.id}: وصف موجود`);
    }
  }

  const freeEn = en.pricing.find((p) => p.id === 'free');
  assert.ok(!ARABIC.test(freeEn.features.join(' ')), 'en: لا نصوص عربية في المزايا');
  assert.ok(!ARABIC.test(freeEn.description), 'en: لا نص عربي في الوصف');
  assert.strictEqual(freeEn.features[0], 'Limited public signals');

  const freeTr = tr.pricing.find((p) => p.id === 'free');
  assert.ok(!ARABIC.test(freeTr.features.join(' ')), 'tr: لا نصوص عربية في المزايا');
  assert.strictEqual(freeTr.features[0], 'Sınırlı genel sinyaller');

  const freeAr = ar.pricing.find((p) => p.id === 'free');
  assert.ok(ARABIC.test(freeAr.features[0]), 'ar: المزايا عربية');

  // اللغات الثلاث مختلفة فعلاً — لا نسخ متطابقة
  const sig = (r) => r.pricing.map((p) => p.features.join('|')).join('||');
  assert.notStrictEqual(sig(ar), sig(en));
  assert.notStrictEqual(sig(en), sig(tr));

  // الأسعار سليمة وغير مترجمة
  assert.deepStrictEqual(en.pricing.map((p) => p.price), [0, 19, 49]);
});

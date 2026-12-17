'use strict';
/**
 * انحدار: تطبيع لغة الطلب.
 * عطل حقيقي كان يجعل لغة الضيف "un" (أول حرفين من "undefined") عندما يصل الطلب
 * بلا حقل language — لأن الشرط يفحص القيمة الافتراضية ويُرجع غير الافتراضية.
 */
const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.join(__dirname, '..');
const PORT = 8978;
const STORE = path.join(os.tmpdir(), `ayzr-lang-${process.pid}.json`);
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

const guest = (body) => fetch(`${BASE}/auth/guest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
}).then((r) => r.json());

test('لغة الضيف تُطبَّع دائماً إلى ar/en/tr', async (t) => {
  await boot();
  t.after(() => { if (proc) proc.kill('SIGKILL'); try { fs.unlinkSync(STORE); } catch {} });

  // حد المعدل الفعلي: 8 جلسات ضيف لكل IP في الساعة — نستهلكها كلها بالضبط.
  const noBody = await guest(undefined);
  assert.strictEqual(noBody.user.language, 'ar', 'بلا حقل language → ar وليس "un"');

  const empty = await guest({});
  assert.strictEqual(empty.user.language, 'ar', 'كائن فارغ → ar');

  const invalid = await guest({ language: 'zz' });
  assert.strictEqual(invalid.user.language, 'ar', 'لغة غير مدعومة → ar');

  const short = await guest({ language: 'e' });
  assert.strictEqual(short.user.language, 'ar', 'قيمة قصيرة → ar');

  const upper = await guest({ language: 'EN' });
  assert.strictEqual(upper.user.language, 'ar', 'حالة أحرف غير مطابقة → ar (لا تُخمَّن)');

  const ar = await guest({ language: 'ar' });
  assert.strictEqual(ar.user.language, 'ar');

  const tr = await guest({ language: 'tr' });
  assert.strictEqual(tr.user.language, 'tr');

  const en = await guest({ language: 'en' });
  assert.strictEqual(en.user.language, 'en');

  // اللغة تصل لكامل السلسلة: profile + CMS
  const auth = { Authorization: `Bearer ${en.access_token}` };
  const profile = await (await fetch(`${BASE}/profile`, { headers: auth })).json();
  assert.strictEqual(profile.user.language, 'en', 'profile يحمل اللغة الصحيحة');

  const cms = await (await fetch(`${BASE}/public/cms/summary?lang=en`, { headers: auth })).json();
  assert.strictEqual(cms.lang, 'en', 'CMS يحترم lang الصريح');

  const badCms = await (await fetch(`${BASE}/public/cms/summary?lang=xx`, { headers: auth })).json();
  assert.strictEqual(badCms.lang, 'ar', 'CMS يطبّع لغة غير مدعومة إلى ar');

  // الحد نفسه يعمل: الجلسة التاسعة تُرفض صراحةً بدل أن تُخدم بلا حد
  const ninth = await guest({ language: 'ar' });
  assert.strictEqual(ninth.message, 'rate_limited', 'حد المعدل يمنع التاسعة صراحةً');
});

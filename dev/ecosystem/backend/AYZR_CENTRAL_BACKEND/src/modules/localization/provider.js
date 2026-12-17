'use strict';
/**
 * مزودو الترجمة — أربعة مسارات قابلة للتبديل من لوحة المالك دون إعادة بناء (المواصفة قسم 11):
 *  builtin            : قاموس المصطلحات المدمج — حتمي بلا شبكة. تصنيف صادق: النتيجة دائماً «جزئية» (partial)
 *                       — استبدال مصطلحات ليس ترجمة كاملة أبداً، ولا يُعرض للمستخدم كمترجم.
 *  zai-cli            : ذكاء اصطناعي عبر أمر z-ai على الخادم — التوفر يُفحص فعلياً (وجود الأمر + تشغيله) لا افتراضاً.
 *  openai-compatible  : أي واجهة متوافقة OpenAI (TRANSLATE_API_BASE/KEY/MODEL من بيئة الخادم فقط).
 *  auto               : يفحص التوفر الفعلي أولاً ثم يجرّب بالترتيب — يوثق سبب فشل كل محاولة.
 * ممنوع: مفاتيح داخل الكود/المخزن/الحزمة — المفاتيح من بيئة الخادم حصراً (المواصفة قسم 14).
 * حماية الأرقام والرموز المحمية (قسم 4): البروتومبت يمنع تغييرها + تحقق لاحق إلزامي في service.js.
 * مزود test-complete: للتشغيل الاختباري فقط (AYZR_TEST_MODE=1) — ترجمة حتمية كاملة بلا شبكة، ولا يسجل
 *   في الإنتاج إطلاقاً (واضح في الكود والتوثيق).
 */
'use strict';

const { execFile } = require('child_process');
const crypto = require('crypto');
const { DEFAULT_TERMS } = require('./glossary');

const LANG_NAME = { ar: 'Arabic', en: 'English', tr: 'Turkish' };
const AR_RE = /[\u0600-\u06FF]/;
const LATIN_RE = /[A-Za-z]/;

function buildPrompt(text, from, to) {
  return [
    'You are the official translation engine of AYZR, a gold trading recommendations platform.',
    `Translate the following ${LANG_NAME[from]} message to ${LANG_NAME[to]}.`,
    'STRICT RULES:',
    '1. Keep every number, price, decimal, date and currency EXACTLY as-is (never round, convert or reformat).',
    '2. NEVER add trading advice, warnings or any content not present in the original.',
    '3. Use professional trading terminology, keep it concise (used in push notifications).',
    '4. Preserve the original tone and meaning. Do not translate ticker symbols like XAUUSD or keywords BUY/SELL/TP1/TP2/TP3/SL/BE.',
    '5. Reply ONLY with the translation text — no quotes, no explanation, no markdown.',
    '',
    'TEXT TO TRANSLATE:',
    text,
  ].join('\n');
}

/** builtin: استبدال مصطلحات القاموس حتمياً — يعيد النص + نسبة تغطية معلوماتية. */
function builtinTranslate(text, from, to, glossaryTerms) {
  if (from === to) return { text: String(text), coverage: 1 };
  const terms = glossaryTerms && glossaryTerms.length ? glossaryTerms : DEFAULT_TERMS;
  const src = String(text);
  let out = src;
  const sorted = [...terms].sort((a, b) => Math.max((b.ar || '').length, (b[from] || '').length) - Math.max((a.ar || '').length, (a[from] || '').length));
  for (const t of sorted) {
    try {
      if (from === 'ar' && t[to]) out = out.split(t.ar).join(t[to]);           // ar → en/tr
      else if (to === 'ar' && t[from]) out = out.split(t[from]).join(t.ar);    // en/tr → ar (ردود المستخدمين)
    } catch { /* حرفية خاصة regex — تجاهل آمن */ }
  }
  // نسبة التغطية: حصة كلمات المصدر التي استُبدلت فعلاً (معلوماتية — التصنيف partial دائماً)
  const words = src.split(/[\s،,.؛;:—\-()]+/).filter(w => w && !/^\d+(\.\d+)?%?$/.test(w));
  let replaced = 0;
  for (const w of words) {
    const hit = terms.some(t => (from === 'ar' ? t.ar === w : (t[from] || '') === w) && (to === 'ar' ? t.ar : t[to]));
    if (hit) replaced++;
  }
  const coverage = words.length ? replaced / words.length : 0;
  return { text: out, coverage };
}

// الرموز/الكلمات المحمية التي يجب أن تظهر حرفياً في الترجمة (قسم 4)
const PROTECTED_PATTERNS = [/\bXAU\/?USD\b/gi, /\bBUY\b/gi, /\bSELL\b/gi, /\bTP[123]\b/gi, /\bSL\b/gi, /\bBE\b/gi, /\bXAUUSD\b/gi];
function extractProtected(text) {
  const found = [];
  for (const re of PROTECTED_PATTERNS) {
    const m = String(text || '').match(re);
    if (m) found.push(...m.map(x => x.toUpperCase()));
  }
  return found.sort();
}
function protectedMatch(source, translated) {
  const a = extractProtected(source), b = extractProtected(translated);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// ---------- فحص التوفر الفعلي (لا افتراضات ثابتة) ----------
const probeCache = new Map(); // name → { at, result }
const PROBE_TTL = 60 * 1000;

function probeZaiCli() {
  return new Promise((resolve) => {
    execFile('z-ai', ['--version'], { timeout: 10000 }, (err, stdout) => {
      if (err) return resolve({ available: false, error: err.code === 'ENOENT' ? 'z-ai غير مثبت على الخادم' : (err.killed ? 'timeout' : `error:${err.code || 'unknown'}`) });
      resolve({ available: true, version: String(stdout || '').split('\n')[0].slice(0, 80) || 'ok' });
    });
  });
}
async function probeAvailability(name, env = process.env) {
  if (name === 'builtin') return { available: true, detail: 'مدمج — دائماً متاح (ترجمة محدودة بالقاموس)' };
  if (name === 'test-complete') {
    const ok = env.AYZR_TEST_MODE === '1';
    return { available: ok, detail: ok ? 'مزود اختبار حتمي (AYZR_TEST_MODE=1)' : 'غير متاح خارج بيئة الاختبار' };
  }
  const hit = probeCache.get(name);
  if (hit && Date.now() - hit.at < PROBE_TTL) return hit.result;
  let result;
  if (name === 'zai-cli') result = await probeZaiCli();
  else if (name === 'openai-compatible') {
    result = (env.TRANSLATE_API_BASE && env.TRANSLATE_API_KEY)
      ? { available: true, detail: 'مهيأ من البيئة (الاتصال يُتحقق بـاختبار الاتصال)' }
      : { available: false, error: 'TRANSLATE_API_BASE / TRANSLATE_API_KEY غير مضبوطة في بيئة الخادم' };
  } else result = { available: false, error: 'مزود غير معروف' };
  probeCache.set(name, { at: Date.now(), result });
  return result;
}
function availabilitySnapshot(names, env = process.env) {
  // مزامن من ذاكرة الكاش فقط — للعرض الفوري؛ الفحص الحي عبر testConnection
  return Object.fromEntries(names.map(n => {
    const hit = probeCache.get(n);
    if (n === 'builtin') return [n, { available: true }];
    if (n === 'openai-compatible') return [n, { available: !!(env.TRANSLATE_API_BASE && env.TRANSLATE_API_KEY) }];
    if (n === 'test-complete') return [n, { available: env.AYZR_TEST_MODE === '1' }];
    return [n, hit ? { available: hit.result.available, checkedAt: new Date(hit.at).toISOString(), error: hit.result.error || null, version: hit.result.version || null } : { available: null, checkedAt: null, error: 'لم يُفحص بعد — استخدم اختبار الاتصال' }];
  }));
}

/** اختبار اتصال حقيقي بمزود: ترجمة عينة قصيرة وإرجاع النتيجة/الزمن/السبب. */
async function testConnection(name, env = process.env, glossary = null) {
  const started = Date.now();
  try {
    const probe = await probeAvailability(name, env);
    if (!probe.available) return { provider: name, ok: false, latencyMs: Date.now() - started, error: probe.error || 'غير متاح', checkedAt: new Date().toISOString() };
    const sample = 'اختبار الاتصال — سعر الذهب 2688.5';
    let text;
    if (name === 'builtin') text = builtinTranslate(sample, 'ar', 'en', glossary).text;
    else if (name === 'test-complete') text = testCompleteTranslate(sample, 'ar', 'en');
    else if (name === 'zai-cli') text = await zaiCliTranslate(sample, 'ar', 'en', 30000);
    else if (name === 'openai-compatible') text = await openaiTranslate(sample, 'ar', 'en', env);
    else throw new Error('unknown_provider');
    if (!text || !String(text).trim()) throw new Error('empty_result');
    return { provider: name, ok: true, latencyMs: Date.now() - started, sample: String(text).slice(0, 120), checkedAt: new Date().toISOString() };
  } catch (e) {
    return { provider: name, ok: false, latencyMs: Date.now() - started, error: e.message || 'فشل غير معروف', checkedAt: new Date().toISOString() };
  }
}

// مزود اختبار حتمي كامل — AYZR_TEST_MODE فقط (ترجمة كاملة عبر قاموس موسّع + قوالب جمل)
const TEST_SENTENCES = [
  { ar: 'مرحباً بالجميع', en: 'Hello everyone', tr: 'Herkese merhaba' },
  { ar: 'سنبدأ تغطية', en: 'We will start covering', tr: 'Yayına başlayacağız' },
  { ar: 'جلسة نيويورك', en: 'the New York session', tr: 'New York seansı' },
  { ar: 'على الذهب', en: 'on gold', tr: 'altın üzerinde' },
  { ar: 'انتباه', en: 'Attention', tr: 'Dikkat' },
  { ar: 'تأمين الصفقة تم', en: 'the trade is secured', tr: 'işlem güvenceye alındı' },
  { ar: 'وقف الخسارة عند نقطة الدخول', en: 'Stop Loss at the entry point', tr: 'Zarar Durdur giriş noktasında' },
  { ar: 'تم تعديل الرسالة', en: 'the message has been updated', tr: 'mesaj güncellendi' },
  { ar: 'بنجاح', en: 'successfully', tr: 'başarıyla' },
  { ar: 'أول نسخة من الرسالة', en: 'the first version of the message', tr: 'mesajın ilk sürümü' },
  { ar: 'سيولة قوية', en: 'strong liquidity', tr: 'güçlü likidite' },
  { ar: 'في الجلسة', en: 'in the session', tr: 'seans içinde' },
  { ar: 'ملاحظة مهمة', en: 'Important note', tr: 'Önemli not' },
  { ar: 'اختبار الفشل النهائي', en: 'final failure test', tr: 'son hata testi' },
  { ar: 'التحليل', en: 'Analysis', tr: 'Analiz' },
  { ar: 'الذهب صعودي', en: 'gold is bullish', tr: 'altın yükselişte' },
  { ar: 'فوق منطقة الدعم', en: 'above the support zone', tr: 'destek bölgesinin üzerinde' },
  { ar: 'الهدف الأول', en: 'the first target', tr: 'ilk hedef' },
  { ar: 'ملاحظة', en: 'Note', tr: 'Not' },
  { ar: 'اختبار تشخيصي', en: 'diagnostic test', tr: 'tanı testi' },
  { ar: 'منطقة المقاومة', en: 'the resistance zone', tr: 'direnç bölgesi' },
  { ar: 'اختبار النص الفارغ', en: 'the empty text test', tr: 'boş metin testi' },
  { ar: 'رسالة للإلغاء', en: 'the message for cancellation', tr: 'iptal için mesaj' },
  { ar: 'سيولة قوية في الجلسة', en: 'strong liquidity in the session', tr: 'seansta güçlü likidite' },
  { ar: 'سنبدأ تغطية جلسة نيويورك على الذهب', en: 'we will start covering the New York session on gold', tr: 'New York seansını altında yayına alacağız' },
  { ar: 'ثم', en: 'then', tr: 'sonra' },
  { ar: 'مع', en: 'with', tr: 'ile' },
  { ar: 'على', en: 'on', tr: 'üzerinde' },
  { ar: 'في', en: 'in', tr: 'içinde' },
  { ar: 'لمنطقة المقاومة', en: 'the resistance zone', tr: 'direnç bölgesi' },
  { ar: 'للتوطين', en: 'for localization', tr: 'için yerelleştirme' },
  { ar: 'سنة', en: '', tr: '' },
];
function testCompleteTranslate(text, from, to) {
  let out = String(text);
  // الأطول أولاً (عبارات الجمل قبل الكلمات المفردة) ثم قاموس المصطلحات المدمج للبقايا
  const pairs = [];
  for (const d of TEST_SENTENCES) {
    const k = from === 'ar' ? d.ar : (from === 'en' ? d.en : d.tr);
    const v = to === 'ar' ? d.ar : (to === 'en' ? d.en : d.tr);
    if (k && v && k !== v) pairs.push([k, v]);
  }
  pairs.sort((a, b) => b[0].length - a[0].length);
  for (const [k, v] of pairs) out = out.split(k).join(v);
  const b2 = builtinTranslate(out, from, to, null);
  return typeof b2 === 'string' ? b2 : b2.text;
}

function parseCliContent(raw) {
  // مخرجات z-ai chat: أسطر سجل ثم JSON كامل → choices[0].message.content (قد يكون مغلفاً بـ```json)
  const start = raw.indexOf('{');
  if (start < 0) throw new Error('cli_no_json');
  // استخراج متوازن للأقواس — يتجاهل أي أسطر سجل قبل أو بعد الـJSON
  let depth = 0, end = -1, inStr = false, esc = false;
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  if (end < 0) throw new Error('cli_no_json');
  const parsed = JSON.parse(raw.slice(start, end));
  let content = parsed?.choices?.[0]?.message?.content || '';
  content = content.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  return content;
}

function zaiCliTranslate(text, from, to, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    const prompt = buildPrompt(text, from, to);
    execFile('z-ai', ['chat', '--prompt', prompt], { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error('zai_cli:' + (err.code === 'ENOENT' ? 'not_installed' : (err.killed ? 'timeout' : 'error'))));
      try { resolve(parseCliContent(String(stdout || '') + String(stderr || ''))); }
      catch (e) { reject(new Error('zai_cli:parse')); }
    });
  });
}

async function openaiTranslate(text, from, to, env) {
  const base = env.TRANSLATE_API_BASE, key = env.TRANSLATE_API_KEY, model = env.TRANSLATE_MODEL || 'gpt-4o-mini';
  if (!base || !key) throw new Error('openai:not_configured');
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 45000);
  try {
    const r = await fetch(base.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model, temperature: 0.1, messages: [{ role: 'system', content: 'You are AYZR trading content translator. Never alter numbers. Never add advice.' }, { role: 'user', content: buildPrompt(text, from, to) }] }),
      signal: controller.signal,
    });
    if (!r.ok) throw new Error('openai:http_' + r.status);
    const j = await r.json();
    return String(j.choices?.[0]?.message?.content || '').trim();
  } finally { clearTimeout(t); }
}

/**
 * نقطة الدخول: translate(text, from, to, {provider, glossary, env, model})
 * → {text, provider, quality: 'complete'|'partial', coverage?, attempts[], ...}
 * quality=partial للقاموس المدمج دائماً (استبدال مصطلحات ≠ ترجمة كاملة).
 */
async function translate(text, from, to, opts = {}) {
  const chars = String(text || '').length;
  const started = Date.now();
  const env = opts.env || process.env;
  const provider = opts.provider || 'auto';
  const result = { attempts: [] };
  const order = provider === 'auto'
    ? ['zai-cli', 'openai-compatible', 'builtin']
    : provider === 'zai-cli' ? ['zai-cli', 'builtin']
    : provider === 'openai-compatible' ? ['openai-compatible', 'builtin']
    : provider === 'test-complete' ? ['test-complete']
    : ['builtin'];
  if (provider === 'auto' && env.AYZR_TEST_MODE === '1') order.unshift('test-complete'); // بيئة الاختبار فقط
  let lastErr = null;
  for (const name of order) {
    if (name === 'test-complete' && env.AYZR_TEST_MODE !== '1') continue;
    // فحص التوفر الفعلي قبل المحاولة (لا افتراضات)
    const probe = await probeAvailability(name, env);
    if (!probe.available && name !== 'builtin') {
      result.attempts.push({ provider: name, skipped: true, reason: probe.error || 'unavailable' });
      continue;
    }
    try {
      if (name === 'zai-cli') result.text = await zaiCliTranslate(text, from, to);
      else if (name === 'openai-compatible') result.text = await openaiTranslate(text, from, to, env);
      else if (name === 'test-complete') result.text = testCompleteTranslate(text, from, to);
      else {
        const b = builtinTranslate(text, from, to, opts.glossary);
        result.text = b.text; result.coverage = b.coverage;
        result.quality = 'partial'; // القاموس المدمج: تصنيف صادق — ترجمة محدودة لا تُعرض كمكتملة
      }
      result.provider = name;
      if (result.quality !== 'partial') result.quality = 'complete';
      result.attempts.push({ provider: name, ok: true });
      break;
    } catch (e) {
      lastErr = e;
      result.attempts.push({ provider: name, ok: false, reason: e.message });
    }
  }
  if (!result.provider) throw lastErr || new Error('no_provider');
  return { text: result.text, provider: result.provider, quality: result.quality || 'complete', coverage: result.coverage, attempts: result.attempts, modelVersion: opts.model || result.provider, chars, durationMs: Date.now() - started, id: crypto.randomBytes(4).toString('hex') };
}

module.exports = { translate, buildPrompt, builtinTranslate, testCompleteTranslate, probeAvailability, availabilitySnapshot, testConnection, extractProtected, protectedMatch, parseCliContent, extractNumbers: require('./glossary').extractNumbers };

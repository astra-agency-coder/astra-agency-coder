'use strict';
/**
 * خدمة التوطين المركزية — المحلل يكتب بالعربية فقط، وكل مستخدم يقرأ بلغته (المواصفة 1-13).
 * التدفق: محتوى عربي → سجل ContentTranslations + طوابير TranslationJobs (وظيفة لكل لغة/إصدار)
 * → Worker خلفي (retry بـExponential Backoff + Idempotency) → تحقق سلامة الأرقام → حفظ النسخة.
 * قواعد صارمة:
 *  - النص الأصلي لا يُعدل أبداً؛ الترجمة نسخة مستقلة مع إصدار المحتوى (version/sourceHash).
 *  - البيانات المنظمة (أسعار/أهداف/اتجاه) خارج المسار حرفياً — لا تُرسل للمزود.
 *  - فشل المزود لا يوقف النشر ولا يفقد الأصل — الأصل يُعرض فوراً والوظيفة تبقى/retry.
 *  - ترجمة واحدة لكل لغة توزَّع على كل المستخدمين — لا طلبات لكل مستخدم (قسم 12).
 *  - تجاوز حد الإنفاق اليومي → الوظائف تبقى queued (مؤجلة) لا failed.
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../../config');
const { DEFAULT_TERMS, numbersMatch } = require('./glossary');
const provider = require('./provider');
const templates = require('./templates');

let store = null; let auditFn = null; let timers = null;

const DEFAULT_SETTINGS = {
  enabled: true,
  languages: ['en', 'tr'],           // اللغات الهدف (ar هو المصدر دائماً)
  defaultSource: 'ar',
  provider: 'auto',                  // auto | zai-cli | openai-compatible | builtin
  model: 'glm-4.6',
  dailyCharCap: 500000,              // حد الإنفاق اليومي (أحرف) — يتجمد الطابور عند التجاوز
  simulation: 'none',                // none | outage | numeric_mismatch | empty_result — أداة اختبار الفشل للوحة
  stats: { requests: 0, completed: 0, failed: 0, needsReview: 0, chars: 0, byDay: {} },
};

function settings() {
  if (!store.data.translateSettings) store.data.translateSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  // دمج المفاتيح الجديدة عند ترقية الإصدار دون إتلاف الإعدادات القائمة
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) if (store.data.translateSettings[k] === undefined) store.data.translateSettings[k] = v;
  return store.data.translateSettings;
}

function glossaryList() {
  if (!store.data.glossary) return null; // الافتراضي المدمج
  return store.data.glossary;
}

function todayKey() { return new Date().toISOString().slice(0, 10); }

function bind(s, audit) { store = s; auditFn = audit; }

function hashText(text) { return crypto.createHash('sha256').update(String(text || ''), 'utf8').digest('hex').slice(0, 16); }

/**
 * ضمان وجود الترجمات لمحتوى ما — Idempotent لكل (contentId, lang, version).
 * يُستدعى بعد نجاح العملية الأساسية (النشر/الإرسال) — لا يمنعها أبداً ولا يرمي.
 */
function ensureTranslations({ contentId, type, sourceText, targetLangs, maxChars = 20000, correlationId = null, sourceLang = null }) {
  try {
    const s = settings();
    if (!s.enabled || !sourceText || !String(sourceText).trim()) return null;
    const text = String(sourceText).slice(0, maxChars);
    const srcLang = ['ar', 'en', 'tr'].includes(sourceLang) ? sourceLang : s.defaultSource;
    // لغات الهدف = المطلوبة صراحةً إن وُجدت وإلا المفعّلة — وتُستبعد لغة المصدر الفعلية دائماً
    const langs = (targetLangs && targetLangs.length ? targetLangs : s.languages).filter(l => l !== srcLang);
    store.data.contentTranslations = store.data.contentTranslations || {};
    let rec = store.data.contentTranslations[contentId];
    const h = hashText(text);
    if (!rec) {
      rec = store.data.contentTranslations[contentId] = {
        contentId, type, sourceLang: srcLang, sourceText: text,
        sourceHash: h, version: 1, translations: {}, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
    } else if (rec.sourceHash !== h) {
      // تغيّر النص الأصلي → إصدار جديد؛ الترجمات القديمة تُحفظ مع إصدارها ولا تُقدَّم للحالي
      rec.version = (rec.version || 1) + 1;
      rec.sourceText = text; rec.sourceHash = h; rec.translations = {};
      rec.updatedAt = new Date().toISOString();
    } else {
      const s0 = settings();
      const needsRetry = (l, tr1) => !tr1 || tr1.version !== rec.version
        || (tr1.status === 'partial' && (s0.provider !== 'builtin' || process.env.AYZR_TEST_MODE === '1'))
        || tr1.status === 'rejected';
      const pending = langs.some(l => needsRetry(l, rec.translations[l]));
      if (!pending) return rec; // كل شيء مكتمل لنفس الإصدار — لا وظائف جديدة (منع التكرار)
    }
    store.data.translationJobs = store.data.translationJobs || [];
    let added = 0;
    for (const lang of langs) {
      const tr1 = rec.translations[lang];
      const stalePartial = tr1 && tr1.version === rec.version && (tr1.status === 'partial' || tr1.status === 'rejected') && ['auto', 'zai-cli', 'openai-compatible'].includes(s.provider) || (tr1 && tr1.status === 'rejected' && process.env.AYZR_TEST_MODE === '1' && tr1.version === rec.version);
      if (stalePartial) { // إعادة المحاولة المسموحة: أزل حاجز منع التكرار للإصدار نفسه
        for (const j of store.data.translationJobs) if (j.contentId === contentId && j.targetLanguage === lang && j.version === rec.version && j.status === 'completed') j.status = 'superseded';
      }
      const existing = (store.data.translationJobs || []).find(j => j.contentId === contentId && j.targetLanguage === lang && j.version === rec.version && !['failed', 'superseded', 'cancelled'].includes(j.status));
      if (existing && !stalePartial) continue;
      store.data.translationJobs.push({
        id: `tj-${crypto.randomBytes(5).toString('hex')}`,
        contentId, contentType: type, targetLanguage: lang, sourceLanguage: s.defaultSource,
        version: rec.version, status: 'queued', retryCount: 0, nextAttemptAt: null,
        errorMessage: null, createdAt: new Date().toISOString(), completedAt: null,
      });
      added++;
    }
    store.save();
    return { contentId, version: rec.version, jobsAdded: added };
  } catch (e) {
    // التوطين لا يكسر العملية الأساسية أبداً — يُسجل ويُتجاهل
    try { auditFn && auditFn({ action: 'translation.enqueue_failed', result: 'failed', targetType: 'content', targetId: String(contentId), reason: e.message }); } catch { }
    return null;
  }
}

// ---------- بوابة قبول الترجمة (تصحيح التدقيق F1/F2/F4) ----------
// أي نتيجة لا تجتاز هذه الشروط لا تُسجل completed أبداً: فارغ/قصير/لغة خاطئة/أرقام أو رموز محمية متغيرة.
const AR_RE = /[\u0600-\u06FF]/; const LATIN_RE = /[A-Za-z]/;
function validateTranslation(sourceText, text, targetLang) {
  const t = String(text || '');
  if (!t.trim()) return { ok: false, reason: 'empty_translation', fatal: true };
  if (t.trim().length < Math.max(2, String(sourceText || '').length * 0.1)) return { ok: false, reason: 'translation_too_short' };
  const letters = t.replace(/\d+|\s|\p{P}/gu, '');
  if (targetLang === 'en' || targetLang === 'tr') {
    if (!LATIN_RE.test(letters)) return { ok: false, reason: 'target_language_mismatch' };
    const residualAr = (letters.match(/[\u0600-\u06FF]/g) || []).length;
    if (letters.length && residualAr / letters.length > 0.2) return { ok: false, reason: 'residual_source_script' };
  } else if (targetLang === 'ar') {
    if (!AR_RE.test(letters)) return { ok: false, reason: 'target_language_mismatch' };
  }
  if (!numbersMatch(sourceText, t)) return { ok: false, reason: 'numeric_mismatch' };
  if (!provider.protectedMatch(sourceText, t)) return { ok: false, reason: 'protected_tokens_mismatch' };
  return { ok: true };
}

const RETRY_DELAYS_SEC = [5, 20, 80, 300]; // Exponential Backoff
const MAX_ATTEMPTS = Math.max(0, parseInt(process.env.TRANSLATION_MAX_ATTEMPTS || '4', 10)); // قابل للتهيئة

/** معالجة وظيفة واحدة من الطابور — آمنة للتشغيل المتكرر. تعيد true إذا عالجت شيئاً. */
async function processOne() {
  const s = settings();
  store.data.translationJobs = store.data.translationJobs || [];
  const now = Date.now();
  const job = store.data.translationJobs.find(j => j.status === 'queued' || (j.status === 'retry_wait' && j.nextAttemptAt && new Date(j.nextAttemptAt) <= new Date(now).toISOString()));
  if (!job) return false;
  // حد الإنفاق: تتجمد الوظائف (queued) لا تفشل — وتستأنف تلقائياً في يوم جديد
  const dayStats = s.stats.byDay[todayKey()] = s.stats.byDay[todayKey()] || { chars: 0, requests: 0, completed: 0, failed: 0 };
  if (dayStats.chars >= s.dailyCharCap) return false;
  const rec = (store.data.contentTranslations || {})[job.contentId];
  if (!rec || rec.version !== job.version) { job.status = 'failed'; job.errorMessage = 'content_version_gone'; s.stats.failed++; store.save(); return true; }
  job.status = 'processing';
  store.save();
  try {
    if (s.simulation === 'outage') throw new Error('simulated_provider_outage');
    const res = await provider.translate(rec.sourceText, rec.sourceLang, job.targetLanguage, {
      provider: s.provider, model: s.model, glossary: glossaryList(), env: process.env,
    });
    if (s.simulation === 'empty_result') { res.text = '   '; res.provider = res.provider + '+empty_sim'; } // إعادة إنتاج حالة التدقيق: مزود يعيد نصاً فارغاً
    if (s.simulation === 'numeric_mismatch' && job.targetLanguage !== 'ar') {
      // محاكاة مزود يشوه الأرقام — يجب أن يمنعها فحص السلامة (قسم 4)
      res.text = String(res.text).replace(/\d+(?:\.\d+)?/, '0');
      res.provider = res.provider + '+mismatch_sim';
    }
    dayStats.chars += res.chars; dayStats.requests += 1;
    s.stats.requests += 1; s.stats.chars += res.chars;
    // بوابة القبول: فارغ/قصير قاتل → فشل بالمحاولات؛ لغة/أرقام/رموز → needs_review؛ builtin → partial صادق
    const v = validateTranslation(rec.sourceText, res.text, job.targetLanguage);
    if (!v.ok && v.fatal) throw new Error(v.reason);
    // التصنيف الصادق: partial للقاموس المدمج دائماً (استبدال مصطلحات ≠ ترجمة كاملة)
    // — بقايا اللغة/الأرقام تُسجل كسبب فحص لكن لا تُحوَّل للمراجعة إلا مع مزود ذكي
    let status = 'completed';
    if (res.quality === 'partial') status = 'partial';
    else if (!v.ok) status = 'needs_review';
    rec.translations[job.targetLanguage] = {
      text: res.text, version: rec.version, status,
      provider: res.provider, modelVersion: res.modelVersion, chars: res.chars, durationMs: res.durationMs,
      translatedAt: new Date().toISOString(), reviewedAt: null, reviewedBy: null,
      numericCheck: v.ok ? 'pass' : v.reason,
      validation: v.ok ? 'pass' : v.reason, quality: res.quality || 'complete', coverage: res.coverage,
    };
    job.status = 'completed'; job.completedAt = new Date().toISOString(); job.provider = res.provider; job.resultQuality = status;
    dayStats.completed++; s.stats.completed++;
    _fireCompleted(job.contentId, job.targetLanguage, status);
    if (status === 'needs_review') { s.stats.needsReview = (s.stats.needsReview || 0) + 1; auditFn && auditFn({ action: 'translation.needs_review', result: 'warning', targetType: 'content', targetId: job.contentId, reason: `${v.reason} for ${job.targetLanguage}` }); }
    if (status === 'partial') { s.stats.partial = (s.stats.partial || 0) + 1; auditFn && auditFn({ action: 'translation.partial', result: 'warning', targetType: 'content', targetId: job.contentId, reason: `builtin قاموس مدمج — ترجمة محدودة (${job.targetLanguage}) — يعاد المحاولة بمزود ذكي أو مراجعة يدوية` }); }
  } catch (e) {
    job.retryCount = (job.retryCount || 0) + 1;
    if (job.retryCount >= Math.min(MAX_ATTEMPTS, RETRY_DELAYS_SEC.length)) {
      job.status = 'failed'; job.errorMessage = e.message;
      dayStats.failed++; s.stats.failed++;
    } else {
      job.status = 'retry_wait';
      job.nextAttemptAt = new Date(Date.now() + RETRY_DELAYS_SEC[job.retryCount - 1] * 1000).toISOString();
      job.errorMessage = e.message;
    }
  }
  store.save();
  return true;
}

/** إلغاء وظيفة (queued/retry_wait/failed) — بمصادقة وصلاحية المالك من اللوحة. */
function cancelJob(jobId) {
  const j = (store.data.translationJobs || []).find(x => x.id === jobId);
  if (!j) return { ok: false, reason: 'job_not_found' };
  if (!['queued', 'retry_wait', 'failed', 'processing'].includes(j.status)) return { ok: false, reason: 'job_not_cancellable', status: j.status };
  j.status = 'cancelled'; j.cancelledAt = new Date().toISOString(); j.errorMessage = j.errorMessage || 'cancelled_by_owner';
  store.save();
  return { ok: true, job: j };
}
/** رفض ترجمة يدوياً → failed/rejected + إعادة جدولة فورية (مراجعة الأصل مقفل). */
function rejectTranslation(contentId, lang) {
  const rec = (store.data.contentTranslations || {})[contentId];
  if (!rec || !rec.translations[lang]) return { ok: false, reason: 'translation_not_found' };
  const t = rec.translations[lang];
  t.status = 'rejected'; t.reviewedAt = new Date().toISOString(); t.rejectedAt = new Date().toISOString();
  store.save();
  const r = ensureTranslations({ contentId, type: rec.type, sourceText: rec.sourceText, targetLangs: [lang] });
  return { ok: true, requeued: r ? r.jobsAdded : 0 };
}
/** إعادة ترجمة صريحة للغة الحالية (بعد تغيير المزود أو بقرار المالك) — تتجاوز حاجز منع التكرار للإصدار نفسه. */
function retranslate(contentId, lang) {
  const rec = (store.data.contentTranslations || {})[contentId];
  if (!rec) return { ok: false, reason: 'not_found' };
  delete rec.translations[lang];
  // العملية القديمة المكتملة لنفس الإصدار تصبح superseded حتى تُنشأ وظيفة جديدة
  for (const j of store.data.translationJobs || []) {
    if (j.contentId === contentId && j.targetLanguage === lang && j.version === rec.version && j.status === 'completed') j.status = 'superseded';
  }
  store.save();
  const r = ensureTranslations({ contentId, type: rec.type, sourceText: rec.sourceText, targetLangs: [lang] });
  return { ok: r && r.jobsAdded > 0, jobsAdded: r ? r.jobsAdded : 0 };
}

// مستمعو اكتمال الترجمة (إعادة بث WS محلي فور جهوزية الترجمة — بدل النشر بالعربية فقط)
const _completedListeners = new Map(); // contentId → Set<cb(lang, status)>
function whenCompleted(contentId, cb) {
  if (!_completedListeners.has(contentId)) _completedListeners.set(contentId, new Set());
  _completedListeners.get(contentId).add(cb);
  // تنظيف ذاتي بعد 5 دقائق (المحتوى القصير يكتمل خلال ثوانٍ)
  setTimeout(() => _completedListeners.delete(contentId), 5 * 60 * 1000).unref?.();
}
function _fireCompleted(contentId, lang, status) {
  const set = _completedListeners.get(contentId);
  if (!set) return;
  for (const cb of set) { try { cb(lang, status); } catch { } }
}

function startWorkers(intervalMs = 600) {
  timers = setInterval(() => {
    (async () => { try { for (let i = 0; i < 4; i++) { if (!(await processOne())) break; } } catch (e) { try { auditFn({ action: 'translation.worker_error', result: 'failed', reason: e.message }); } catch { } } })();
  }, intervalMs);
  return timers;
}
function stopWorkers() { if (timers) clearInterval(timers); }

/**
 * حلّ النص بلغة المستخدم — قاعدة الرجوع (المواصفة قسم 7):
 * لا نص فارغ أبداً: الأصل العربي يُعرض فوراً إن لم تكتمل الترجمة، مع حالة الترجمة.
 */
function resolve(contentId, lang) {
  const rec = (store.data.contentTranslations || {})[contentId];
  if (!rec) return { text: null, original: null, translationStatus: 'none', version: null };
  const l = ['ar', 'en', 'tr'].includes(lang) ? lang : 'ar';
  const t0 = rec.translations[l];
  if (l === rec.sourceLang) {
    // ترجمة مساعدة لنفس لغة المصدر (رد المستخدم → عربي للمحلل): إن اكتملت تُقدَّم كمساعدة ولا تُستبدل بالأصل
    if (t0 && t0.version === rec.version && t0.status === 'completed') {
      return { text: t0.text, original: rec.sourceText, translationStatus: 'helper_completed', version: rec.version, provider: t0.provider, isHelper: true };
    }
    return { text: rec.sourceText, original: rec.sourceText, translationStatus: 'source', version: rec.version };
  }
  const t = t0;
  if (t && t.version === rec.version && t.status === 'completed') {
    return { text: t.text, original: rec.sourceText, translationStatus: 'completed', version: rec.version, provider: t.provider };
  }
  if (t && t.version === rec.version && t.status === 'needs_review') {
    return { text: rec.sourceText, original: rec.sourceText, translationStatus: 'needs_review', version: rec.version, pending: t.text };
  }
  // ترجمة جزئية (builtin) لا تُعرض أبداً كمترجمة — الأصل العربي مؤقتاً + حالة partial + إعادة محاولة تلقائية إن صار المزود ذكياً
  if (t && t.version === rec.version && t.status === 'partial') {
    const s = settings();
    if (['auto', 'zai-cli', 'openai-compatible'].includes(s.provider) || (s.provider === 'test-complete' && process.env.AYZR_TEST_MODE === '1')) {
      ensureTranslations({ contentId, type: rec.type, sourceText: rec.sourceText, targetLangs: [l] });
    }
    return { text: rec.sourceText, original: rec.sourceText, translationStatus: 'partial', version: rec.version, pending: t.text, provider: t.provider };
  }
  // لا ترجمة لهذا الإصدار → أصل عربي + إعادة جدولة تلقائية في الخلفية
  ensureTranslations({ contentId, type: rec.type, sourceText: rec.sourceText, targetLangs: [l] });
  return { text: rec.sourceText, original: rec.sourceText, translationStatus: t ? t.status : 'queued', version: rec.version };
}

/** معاينة قصيرة مترجمة لنص إشعار (المواصفة قسم 8) — الأصل دائماً بديل آمن. */
function resolvePreview(contentId, lang, fallbackAr) {
  const r = resolve(contentId, lang);
  const text = (r.text || fallbackAr || '');
  return { text: text.slice(0, 140), translationStatus: r.translationStatus };
}

function stats() {
  const s = settings();
  const jobs = store.data.translationJobs || [];
  const trans = Object.values(store.data.contentTranslations || {});
  return {
    contents: trans.length,
    translationsCompleted: trans.reduce((a, r) => a + Object.values(r.translations).filter(t => t.status === 'completed').length, 0),
    partial: trans.reduce((a, r) => a + Object.values(r.translations).filter(t => t.status === 'partial').length, 0),
    needsReview: trans.reduce((a, r) => a + Object.values(r.translations).filter(t => t.status === 'needs_review').length, 0),
    avgProcessingMs: (() => { const ds = trans.flatMap(r => Object.values(r.translations)).map(t => t.durationMs).filter(Boolean); return ds.length ? Math.round(ds.reduce((a, b) => a + b, 0) / ds.length) : 0; })(),
    queue: { queued: jobs.filter(j => j.status === 'queued').length, processing: jobs.filter(j => j.status === 'processing').length, retry_wait: jobs.filter(j => j.status === 'retry_wait').length, failed: jobs.filter(j => j.status === 'failed').length, completed: jobs.filter(j => j.status === 'completed').length, cancelled: jobs.filter(j => j.status === 'cancelled').length },
    usage: { totalChars: s.stats.chars, totalRequests: s.stats.requests, todayChars: (s.stats.byDay[todayKey()] || {}).chars || 0, dailyCharCap: s.dailyCharCap },
    languages: s.languages, provider: s.provider, enabled: s.enabled,
  };
}

/** عرض إشعار بلغة المستخدم: قالب ثلاثي + معاينة محتوى المحلل المترجمة — الأصل دائماً بديل آمن. */
function notifView(n, lang) {
  const l = ['ar', 'en', 'tr'].includes(lang) ? lang : 'ar';
  const tpl = templates.resolveNotifText(n.type, l, n.templateArgs || {}, { titleAr: n.titleAr, bodyAr: n.bodyAr });
  let title = tpl.title, body = tpl.body, translationStatus = undefined;
  if (n.previewContentId) {
    const p = resolvePreview(n.previewContentId, l, tpl.template ? '' : n.bodyAr);
    if (p.text) body = p.text;
    translationStatus = p.translationStatus;
  }
  return { title, body, translationStatus };
}

module.exports = { bind, whenCompleted, ensureTranslations, processOne, startWorkers, stopWorkers, resolve, resolvePreview, notifView, stats, settings, glossaryList, hashText, cancelJob, rejectTranslation, retranslate, validateTranslation, DEFAULT_SETTINGS };

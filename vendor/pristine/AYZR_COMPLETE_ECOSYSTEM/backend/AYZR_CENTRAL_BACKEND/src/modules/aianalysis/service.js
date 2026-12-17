'use strict';
/**
 * AYZR AI Market Analysis — أمر التنفيذ قسم 10.
 * دورة كاملة: المحلل يطلب تحليلاً (quick/medium/deep + أطر) → سياق من بيانات الذهب
 * الحقيقية (golddata) → توليد عبر مزود LLM متاح فعلياً (z-ai CLI بprobe أو openai-compatible
 * من البيئة؛ بلا مزود → 503 صادق) → بنية تحليل منظمة → مراجعة المحلل (اعتماد/رفض/تعديل وصف)
 * → نشر للجمهور (all/pro/vip) بلغة المستخدم عبر خدمة التوطين.
 * قواعد: XAUUSD فقط · لا اختراع أسعار/نسب · التحليل ليس توصية ولا يتحول لصفقة ·
 * البيانات القديمة/المفقودة تمنع ادعاء الحداثة.
 */
'use strict';

const { execFile } = require('child_process');
const golddata = require('../golddata/service');

let store = null;
let auditFn = null;
let loc = null; // خدمة التوطين لترجمة التحليلات المنشورة

function bind(s, audit, localization) { store = s; auditFn = audit; loc = localization; store.data.aiAnalyses = store.data.aiAnalyses || []; }

// توفر مزودي التوليد — فحص فعلي (لا افتراضات ثابتة)
const probeCache = new Map();
async function probeZai() {
  const hit = probeCache.get('zai');
  if (hit && Date.now() - hit.at < 60000) return hit.v;
  const v = await new Promise((res) => execFile('z-ai', ['--help'], { timeout: 10000 }, (e, o) => res(e ? { ok: false, err: e.code === 'ENOENT' ? 'not_installed' : 'error' } : { ok: true })));
  probeCache.set('zai', { at: Date.now(), v });
  return v;
}
function providersStatus() {
  return {
    'zai-cli': { configured: true, probed: probeCache.has('zai') },
    'openai-compatible': { configured: !!(process.env.ANALYSIS_API_BASE && process.env.ANALYSIS_API_KEY) },
  };
}

const DEPTH_PROMPTS = {
  quick: 'concise daily snapshot (max 180 words)',
  medium: 'standard analysis (max 400 words)',
  deep: 'deep multi-timeframe analysis (max 800 words)',
};

function buildPrompt(ctx, depth, timeframes) {
  const i = ctx.indicators || {};
  return [
    'You are AYZR AI Market Analysis engine. Analyze GOLD (XAUUSD) ONLY. Never mention other assets.',
    'STRICT RULES:',
    '1. Use ONLY the market data provided below — never invent prices, levels or success rates.',
    '2. Structure your reply as JSON with exactly these keys:',
    '{"market_summary":string,"trend":string,"timeframes":string[],"support_resistance":{"support":number[],"resistance":number[]},"momentum":string,"volatility":string,"indicators_comment":string,"scenarios":[{"name":string,"direction":"bullish"|"bearish"|"neutral","conditions_activation":string,"conditions_invalidation":string,"key_levels":number[]}],"key_levels":number[],"news_note":string}',
    '3. Every scenario must include activation and invalidation conditions.',
    `4. Depth: ${DEPTH_PROMPTS[depth] || DEPTH_PROMPTS.medium}. Timeframes requested: ${(timeframes || ['daily']).join(', ')}.`,
    `5. Data timestamp: ${ctx.dataFreshness?.at || ctx.fetchedAt} (freshness: ${ctx.dataFreshness?.state || 'unknown'}). Reflect data age honestly.`,
    '6. Include a clear risk note that this is not financial advice and not a trade recommendation.',
    '',
    'REAL MARKET DATA (do not contradict it):',
    JSON.stringify({ spot: ctx.spot, indicators: i, last_candles: ctx.candles.slice(-10), source: ctx.source, fetched_at: ctx.fetchedAt }),
  ].join('\n');
}

function parseModelJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('model_no_json');
  return JSON.parse(text.slice(start, end + 1));
}

async function generate(ctx, depth, timeframes) {
  const prompt = buildPrompt(ctx, depth, timeframes);
  let raw = null, provider = null;
  const zai = await probeZai();
  if (zai.ok) {
    raw = await new Promise((resolve, reject) => {
      execFile('z-ai', ['chat', '--prompt', prompt], { timeout: 90000, maxBuffer: 4 * 1024 * 1024 }, (e, o, er) => {
        if (e) return reject(new Error('zai:' + (e.code === 'ENOENT' ? 'not_installed' : 'error')));
        resolve(String(o || '') + String(er || ''));
      });
    });
    provider = 'zai-cli';
  } else if (process.env.ANALYSIS_API_BASE && process.env.ANALYSIS_API_KEY) {
    const r = await fetch(process.env.ANALYSIS_API_BASE.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.ANALYSIS_API_KEY },
      body: JSON.stringify({ model: process.env.ANALYSIS_MODEL || 'gpt-4o-mini', temperature: 0.2, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!r.ok) throw new Error('openai:http_' + r.status);
    raw = (await r.json())?.choices?.[0]?.message?.content || '';
    provider = 'openai-compatible';
  } else {
    const e = new Error('no_provider_available');
    e.providerStatus = providersStatus();
    throw e;
  }
  const text = String(raw || '');
  const s = text.indexOf('{'); const e2 = text.lastIndexOf('}');
  if (s < 0 || e2 <= s) throw new Error('model_no_json');
  const parsed = JSON.parse(text.slice(s, e2 + 1));
  return { analysis: normalizeAnalysis(parsed, ctx), provider };
}

function normalizeAnalysis(a, ctx) {
  const num = (x) => typeof x === 'number' && isFinite(x) ? x : (Number.isFinite(parseFloat(x)) ? parseFloat(x) : null);
  const lv = (arr) => Array.isArray(arr) ? arr.map(num).filter(x => x != null) : [];
  return {
    market_summary: String(a.market_summary || '').slice(0, 2000),
    trend: String(a.trend || 'unspecified'),
    timeframes: Array.isArray(a.timeframes) ? a.timeframes.map(String).slice(0, 6) : [],
    support_resistance: {
      support: lv(a.support_resistance?.support),
      resistance: lv(a.support_resistance?.resistance),
    },
    momentum: String(a.momentum || '').slice(0, 500),
    volatility: String(a.volatility || '').slice(0, 500),
    indicators_comment: String(a.indicators_comment || '').slice(0, 800),
    scenarios: (Array.isArray(a.scenarios) ? a.scenarios : []).slice(0, 4).map(s => ({
      name: String(s.name || 'scenario').slice(0, 60),
      direction: ['bullish', 'bearish', 'neutral'].includes(s.direction) ? s.direction : 'neutral',
      conditions_activation: String(s.conditions_activation || '').slice(0, 400),
      conditions_invalidation: String(s.conditions_invalidation || '').slice(0, 400),
      key_levels: lv(s.key_levels),
    })),
    key_levels: lv(a.key_levels),
    news_note: String(a.news_note || '').slice(0, 500),
    disclaimer: 'هذا تحليل آلي تعليمي وليس توصية تداول أو نصيحة مالية — لا يتحول تلقائياً إلى صفقة.',
    data_at: ctx.dataFreshness?.at || ctx.fetchedAt,
    data_freshness: ctx.dataFreshness?.state || 'unknown',
    source: ctx.source,
  };
}

// ---------- دورة الحياة ----------
function createRequest({ analystId, analystName, depth, timeframes, audiences }) {
  store.data.aiAnalyses = store.data.aiAnalyses || [];
  const req1 = {
    id: 'ai-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    analystId, analystName, symbol: 'XAUUSD',
    depth: ['quick', 'medium', 'deep'].includes(depth) ? depth : 'medium',
    timeframes: Array.isArray(timeframes) && timeframes.length ? timeframes.slice(0, 4).map(String) : ['daily'],
    audiences: Array.isArray(audiences) && audiences.length ? audiences.filter(a => ['all', 'pro', 'vip'].includes(a)) : ['all'],
    status: 'requested', // requested → generating → ready → published | rejected | failed
    createdAt: new Date().toISOString(), result: null, provider: null, error: null,
    review: null,
  };
  store.data.aiAnalyses.unshift(req1);
  store.save();
  return req1;
}

async function processRequest(reqId) {
  const r = (store.data.aiAnalyses || []).find(x => x.id === reqId);
  if (!r) return { ok: false, reason: 'not_found' };
  if (r.status !== 'requested') return { ok: false, reason: 'not_in_requested_state' };
  r.status = 'generating';
  store.save();
  const ctx = await golddata.getAnalysisContext();
  if (!ctx.available) {
    r.status = 'failed'; r.error = ctx.reason; store.save();
    return { ok: false, reason: 'data_unavailable', error: ctx.reason };
  }
  try {
    const { analysis, provider } = await generate(ctx, r.depth, r.timeframes);
    r.result = analysis; r.provider = provider; r.status = 'ready';
    r.dataSnapshot = { spot: ctx.spot?.price ?? null, freshness: ctx.dataFreshness?.state, fetchedAt: ctx.fetchedAt };
    store.save();
    auditFn && auditFn({ action: 'ai.analysis_ready', targetType: 'ai_analysis', targetId: r.id, result: 'success', reason: `provider=${provider} depth=${r.depth}` });
    return { ok: true, request: r };
  } catch (e) {
    r.status = 'failed'; r.error = e.message; r.providerStatus = e.providerStatus || providersStatus();
    store.save();
    auditFn && auditFn({ action: 'ai.analysis_failed', targetType: 'ai_analysis', targetId: r.id, result: 'failed', reason: e.message });
    return { ok: false, reason: 'generation_failed', error: e.message, providerStatus: r.providerStatus };
  }
}

function review(id, analystId, decision, editedNote) {
  const r = (store.data.aiAnalyses || []).find(x => x.id === id);
  if (!r) return { ok: false, reason: 'not_found' };
  if (r.status !== 'ready') return { ok: false, reason: 'not_ready_for_review' };
  if (r.analystId !== analystId) return { ok: false, reason: 'not_owner' };
  if (decision === 'reject') { r.status = 'rejected'; r.review = { by: analystId, decision, at: new Date().toISOString() }; store.save(); return { ok: true, request: r }; }
  if (editedNote) r.result.market_summary = String(editedNote).slice(0, 2000);
  r.status = 'published'; r.publishedAt = new Date().toISOString();
  r.review = { by: analystId, decision: 'approve', at: r.publishedAt, editedNote: !!editedNote };
  // ترجمة ملخص التحليل للغات الهدف (سياسة اللغة: التحليلات تترجم مثل بقية المحتوى)
  try {
    loc.ensureTranslations({ contentId: r.id, type: 'ai_analysis', sourceText: r.result.market_summary, targetLangs: ['en', 'tr'] });
  } catch { }
  store.save();
  auditFn && auditFn({ action: 'ai.analysis_published', targetType: 'ai_analysis', targetId: r.id, result: 'success', reason: `audiences=${r.audiences.join(',')}` });
  return { ok: true, request: r };
}

/** عرض للمستخدم: المنشور فقط + حسب الجمهور + بلغة المستخدم + التصريح دائماً. */
function publishedFor(tier, lang) {
  const list = (store.data.aiAnalyses || [])
    .filter(x => x.status === 'published')
    .filter(x => x.audiences.includes('all') || (tier === 'vip' && x.audiences.includes('vip')) || (tier === 'pro' && (x.audiences.includes('pro') || x.audiences.includes('vip'))))
    .slice(0, 20);
  return list.map(x => {
    const r = lang === 'ar' ? { summary: x.result.market_summary, ts: 'source' } : (() => {
      const t = loc.resolve(x.id, lang);
      return { summary: t.translationStatus === 'completed' ? t.text : x.result.market_summary, ts: t.translationStatus };
    })();
    return {
      id: x.id, depth: x.depth, timeframes: x.timeframes, audiences: x.audiences,
      trend: x.result.trend, summary: r.summary, translation_status: r.ts,
      support_resistance: x.result.support_resistance, key_levels: x.result.key_levels,
      scenarios: x.result.scenarios, momentum: x.result.momentum, volatility: x.result.volatility,
      indicators_comment: x.result.indicators_comment, news_note: x.result.news_note,
      data_at: x.result.data_at, data_freshness: x.result.data_freshness,
      published_at: x.publishedAt, disclaimer: x.result.disclaimer,
    };
  });
}

function stats() {
  const list = store.data.aiAnalyses || [];
  return {
    total: list.length,
    published: list.filter(x => x.status === 'published').length,
    ready: list.filter(x => x.status === 'ready').length,
    failed: list.filter(x => x.status === 'failed').length,
    rejected: list.filter(x => x.status === 'rejected').length,
    providers: providersStatus(),
    goldData: golddata.status(),
  };
}

module.exports = { bind, createRequest, processRequest, review, publishedFor, stats, providersStatus, normalizeAnalysis };

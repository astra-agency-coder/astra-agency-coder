'use strict';
/**
 * AYZR Gold Data Integration — أمر التنفيذ قسم 16.
 * جلب بيانات XAUUSD الحقيقية (Yahoo Finance chart API — لا مفاتيح):
 *  - السعر الفوري: XAUUSD=X (سعر الذهب مقابل الدولار)
 *  - الشموع اليومية: GC=F (عقود ذهب COMEX) 30 يوماً
 * حداثة البيانات (regularMarketTime/meta.regularMarketTime)، جودة، حالة المزامنة،
 * أخطاء الاتصال، توقف المصدر — كلها صادقة ولا بيانات Seed تُقدَّم كأسعار حقيقية.
 * كاش 60 ثانية؛ السجل في store.market.syncHistory/errors.
 */
'use strict';

const UA = { 'User-Agent': 'Mozilla/5.0 (AYZR-Server)' };
const CACHE_TTL = 60 * 1000;

let store = null;
let auditFn = null;
let cache = { at: 0, data: null };

function bind(s, audit) { store = s; auditFn = audit; }

async function fetchJson(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!r.ok) throw new Error('http_' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

function freshnessOf(epochSec) {
  if (!epochSec) return { state: 'unknown', ageMinutes: null };
  const ageMin = Math.max(0, Math.round((Date.now() / 1000 - epochSec) / 60));
  const state = ageMin <= 15 ? 'live' : ageMin <= 120 ? 'recent' : ageMin <= 1440 ? 'delayed' : 'stale';
  return { state, ageMinutes: ageMin, at: new Date(epochSec * 1000).toISOString() };
}

/** الجلب الفعلي: سعر فوري + شموع — بيانات حقيقية من السوق لا مولدة. */
async function getRealData({ candlesDays = 30 } = {}) {
  if (cache.data && Date.now() - cache.at < CACHE_TTL) return cache.data;
  const out = { source: 'yahoo_finance', symbol: 'XAUUSD', spot: null, candles: [], indicators: {}, context: {}, errors: [], fetchedAt: new Date().toISOString() };
  try {
    // المصدر الأساسي: السبوت XAUUSD=X — عند فشله fallback فعلي إلى GC=F (بيانات حقيقية من نفس المصدر)
    let spot = null;
    try { spot = await fetchJson('https://query1.finance.yahoo.com/v8/finance/chart/XAUUSD=X?interval=1m&range=1d'); }
    catch (e1) { spot = await fetchJson('https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1m&range=1d'); }
    const m = spot?.chart?.result?.[0]?.meta;
    if (m && m.regularMarketPrice) {
      out.spot = {
        price: m.regularMarketPrice,
        previousClose: m.chartPreviousClose ?? m.previousClose ?? null,
        change: m.regularMarketPrice && (m.chartPreviousClose ?? m.previousClose) ? +(m.regularMarketPrice - (m.chartPreviousClose ?? m.previousClose)).toFixed(4) : null,
        currency: m.currency || 'USD',
        freshness: freshnessOf(m.regularMarketTime),
        exchange: m.fullExchangeName || null,
      };
    } else out.errors.push('spot_unavailable');
  } catch (e) { out.errors.push('spot_error:' + e.message); }
  try {
    const ch = await fetchJson(`https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1d&range=${Math.max(5, Math.min(90, candlesDays))}d`);
    const res = ch?.chart?.result?.[0];
    if (res?.timestamp?.length) {
      const q = res.indicators.quote[0];
      const candles = res.timestamp.map((ts, i) => ({
        time: new Date(ts * 1000).toISOString().slice(0, 10),
        open: q.open?.[i] ?? null, high: q.high?.[i] ?? null,
        low: q.low?.[i] ?? null, close: q.close?.[i] ?? null,
        volume: q.volume?.[i] ?? 0,
      })).filter(c => c.close != null);
      out.candles = candles;
      out.candleFreshness = freshnessOf(res.meta?.regularMarketTime);
      out.indicators = computeIndicators(candles);
    } else out.errors.push('candles_unavailable');
  } catch (e) { out.errors.push('candles_error:' + e.message); }
  out.ok = !!(out.spot && out.candles.length);
  out.quality = out.ok ? 'good' : (out.spot || out.candles.length ? 'partial' : 'unavailable');
  out.syncState = out.ok ? 'synced' : 'degraded';
  if (store) {
    store.data.market.syncHistory.unshift({ at: out.fetchedAt, ok: out.ok, quality: out.quality, spot: out.spot?.price ?? null, errors: out.errors.slice(0, 3) });
    store.data.market.syncHistory = store.data.market.syncHistory.slice(0, 100);
    if (!out.ok) { store.data.market.errors.unshift({ at: out.fetchedAt, errors: out.errors }); store.data.market.errors = store.data.market.errors.slice(0, 50); }
    store.save();
    auditFn && auditFn({ action: 'golddata.sync', result: out.ok ? 'success' : 'failed', targetType: 'market', targetId: 'XAUUSD', reason: out.errors.join(',') || 'real data synced' });
  }
  cache = { at: Date.now(), data: out };
  return out;
}

/** مؤشرات فنية حتمية من الشموع الحقيقية (لا تخمين): SMA/HL/LR. */
function computeIndicators(candles) {
  const closes = candles.map(c => c.close);
  const sma = (n) => closes.length >= n ? +(closes.slice(-n).reduce((a, b) => a + b, 0) / n).toFixed(4) : null;
  const highs = candles.slice(-14).map(c => c.high).filter(x => x != null);
  const lows = candles.slice(-14).map(c => c.low).filter(x => x != null);
  const last = closes[closes.length - 1];
  return {
    sma20: sma(20), sma50: sma(50),
    resistance14d: highs.length ? +Math.max(...highs).toFixed(4) : null,
    support14d: lows.length ? +Math.min(...lows).toFixed(4) : null,
    lastClose: last != null ? +last.toFixed(4) : null,
    windowDays: closes.length,
  };
}

/** سياق جاهز لمحرك التحليل — يفشل صادقاً عندما تكون البيانات غير متوفرة/قديمة. */
async function getAnalysisContext() {
  const d = await getRealData({});
  if (!d.ok && d.quality === 'unavailable') {
    return { available: false, reason: 'بيانات السوق غير متوفرة الآن (' + d.errors.join('; ') + ') — لا يُنشأ تحليل يوحي بأنه حديث', errors: d.errors };
  }
  return {
    available: true,
    spot: d.spot, candles: d.candles.slice(-30), indicators: d.indicators,
    dataFreshness: d.spot?.freshness || d.candleFreshness || { state: 'unknown' },
    quality: d.quality, fetchedAt: d.fetchedAt, source: d.source,
  };
}

function status() {
  const last = store?.data?.market?.syncHistory?.[0] || null;
  return {
    provider: 'yahoo_finance', symbol: 'XAUUSD', cacheTtlSec: 60,
    lastSync: last || null, cacheAgeSec: cache.at ? Math.round((Date.now() - cache.at) / 1000) : null,
    note: 'بيانات حقيقية من السوق — لا Seed تُقدَّم كأسعار',
  };
}

module.exports = { bind, getRealData, getAnalysisContext, status, computeIndicators };

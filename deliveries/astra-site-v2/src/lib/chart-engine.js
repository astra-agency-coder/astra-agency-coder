/* Astra Trading — Command Deck chart engine (v2).
   Pure <canvas>, zero libraries, zero CDN, no build step.

   Colours come only from brand/tokens.json — never invented:
     bull-400 #16C79A · bear-400 #FF4D6D · gold-300 #E8C766 · violet-300 #C9B0F0
     violet-500 #7C4DFF · flat-400 #8E93A6 · neutral-0 #FFFFFF · neutral-3 #07070C
     neutral-5 #0C0C13 · neutral-8 #12121A · neutral-12 #1B1B26 · neutral-20 #2A2A38
     neutral-40 #5A5F72 · neutral-60 #767C90 · neutral-70 #A9AEBF · neutral-90 #EEF0F7
   Translucent variants are the same tokens with an alpha channel.

   Public surface (frozen contract):
     const chart = new ChartDeck(canvasEl);
     chart.setLegend((key) => label);
     chart.setIndicators({ ema: [21,50,200], rsi: 14, macd: [12,26,9], volume: true });
     chart.render(analysisPayload, { dir: 'ltr' | 'rtl' });
     chart.resize();
     chart.destroy();
   Plus read-only introspection used by the self-check page: getState(). */

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */

export const MIN_BARS = 30;
export const MAX_BARS = 400;
const DEFAULT_BARS = 120;

const TOKEN = {
  bg: '#0C0C13',        // neutral-5
  bgDeep: '#07070C',    // neutral-3
  surface: '#12121A',   // neutral-8
  surface2: '#1B1B26',  // neutral-12
  outline: '#2A2A38',   // neutral-20
  axis: '#5A5F72',      // neutral-40
  dim: '#767C90',       // neutral-60
  text: '#A9AEBF',      // neutral-70
  bright: '#EEF0F7',    // neutral-90
  white: '#FFFFFF',     // neutral-0
  bull: '#16C79A',      // bull-400
  bear: '#FF4D6D',      // bear-400
  gold: '#E8C766',      // gold-300
  violet: '#C9B0F0',    // violet-300
  violetDeep: '#7C4DFF',// violet-500
  flat: '#8E93A6',      // flat-400
};

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

const COL = {
  grid: hexA(TOKEN.outline, 0.62),
  gridStrong: hexA(TOKEN.axis, 0.5),
  axis: hexA(TOKEN.axis, 0.85),
  dim: TOKEN.dim,
  text: TOKEN.text,
  bright: TOKEN.bright,
  bull: TOKEN.bull,
  bear: TOKEN.bear,
  bullBody: hexA(TOKEN.bull, 0.86),
  bearBody: hexA(TOKEN.bear, 0.86),
  bullWick: hexA(TOKEN.bull, 0.95),
  bearWick: hexA(TOKEN.bear, 0.95),
  gold: TOKEN.gold,
  violet: TOKEN.violet,
  support: hexA(TOKEN.bull, 0.15),
  supportEdge: hexA(TOKEN.bull, 0.8),
  resistance: hexA(TOKEN.bear, 0.15),
  resistanceEdge: hexA(TOKEN.bear, 0.8),
  liquidity: TOKEN.violet,
  crosshair: hexA(TOKEN.bright, 0.34),
  tooltipBg: hexA(TOKEN.bgDeep, 0.94),
  tooltipBorder: hexA(TOKEN.axis, 0.9),
  ema: {
    21: TOKEN.violet,
    50: TOKEN.gold,
    200: TOKEN.text,
    other: TOKEN.violetDeep,
  },
  // ~60% lighter than v2 so session tints never compete with the candles
  session: {
    asia: hexA(TOKEN.text, 0.02),
    london: hexA(TOKEN.violet, 0.028),
    london_ny_overlap: hexA(TOKEN.gold, 0.024),
    new_york: hexA(TOKEN.gold, 0.02),
    late: hexA(TOKEN.axis, 0.012),
  },
};

const PAD = { l: 12, t: 12, r: 12 };
const AXIS_MIN = 56;
const TIME_H = 22;
const PANEL_GAP = 10;
const PANEL_DEF = { volume: 60, rsi: 72, macd: 72 };
const PRICE_FONT = '11px "IBM Plex Mono", ui-monospace, monospace';
const SMALL_FONT = '10px "IBM Plex Mono", ui-monospace, monospace';
const BOLD_FONT = 'bold 11px "IBM Plex Mono", ui-monospace, monospace';

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/* candidate "nice" steps: 1/2/5 x 10^n */
const NICE_STEPS = (() => {
  const out = [];
  for (let e = -6; e <= 9; e++) {
    const b = Math.pow(10, e);
    for (const m of [1, 2, 5]) out.push(b * m);
  }
  return out;
})();

/* "nice" 1/2/5 x 10^n ticks, never more than maxTicks */
function niceTicks(min, max, maxTicks = 7) {
  if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1; }
  if (max <= min) max = min + 1;
  const rough = (max - min) / maxTicks;
  let i = NICE_STEPS.findIndex((c) => c >= rough);
  if (i < 0) i = NICE_STEPS.length - 1;
  let step = NICE_STEPS[i];
  let ticks = [];
  const build = () => {
    ticks = [];
    const first = Math.ceil(min / step - 1e-9) * step;
    for (let v = first; v <= max + 1e-9 && ticks.length < 80; v += step) {
      ticks.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toFixed(12));
    }
  };
  build();
  while (ticks.length > maxTicks && i < NICE_STEPS.length - 1) { i++; step = NICE_STEPS[i]; build(); }
  return { ticks, step };
}

function priceDecimals(step) {
  if (!(step > 0)) return 2;
  if (step >= 10) return 0;
  if (step >= 1) return 1;
  if (step >= 0.1) return 2;
  if (step >= 0.01) return 3;
  return 4;
}

/* ------------------------------------------------------------------ */
/* zone selection — the deck shows only the levels that matter         */
/* ------------------------------------------------------------------ */

const ZONE_MAX_PER_SIDE = 4;   // at most 4 supports + 4 resistances
const ZONE_MERGE_ATR = 0.15;   // merge bands closer than this × ATR

function zoneAtr(d) {
  const a = d?.zones?.atr ?? d?.atr;
  return (typeof a === 'number' && isFinite(a) && a > 0) ? a : 0;
}

/* Collapse overlapping / near-adjacent zones of one kind into single bands. */
function mergeZones(list, atr) {
  const src = Array.isArray(list) ? list : [];
  if (src.length < 2) return src.map((z) => ({ low: z.low, high: z.high, touches: z.touches, strength: z.strength }));
  const gap = atr * ZONE_MERGE_ATR;
  const sorted = src.slice().sort((a, b) => a.low - b.low);
  const out = [];
  for (const z of sorted) {
    const cur = out[out.length - 1];
    if (cur && z.low <= cur.high + gap) {
      cur.low = Math.min(cur.low, z.low);
      cur.high = Math.max(cur.high, z.high);
      cur.touches += (z.touches || 0);
      cur.strength = Math.max(cur.strength, z.strength || 0);
    } else {
      out.push({ low: z.low, high: z.high, touches: z.touches || 0, strength: z.strength || 0 });
    }
  }
  return out;
}

/* Rank by strength then touches; prefer touches >= 2 unless fewer than `cap`
   such zones exist, in which case fill the remainder by strength. */
function selectZones(list, atr, cap = ZONE_MAX_PER_SIDE) {
  const merged = mergeZones(list, atr);
  const byRank = (a, b) => (b.strength - a.strength) || (b.touches - a.touches) || (b.high - a.high);
  const strong = merged.filter((z) => z.touches >= 2).sort(byRank);
  const out = strong.slice(0, cap);
  if (out.length < cap) {
    const rest = merged.filter((z) => z.touches < 2).sort(byRank);
    out.push(...rest.slice(0, cap - out.length));
  }
  return out.slice(0, cap);
}

/* 1–3 dots: a compact read on zone strength. */
function strengthDots(strength) {
  const s = (typeof strength === 'number' && isFinite(strength)) ? strength : 0.5;
  if (s >= 0.9) return 3;
  if (s >= 0.6) return 2;
  return 1;
}

/* ------------------------------------------------------------------ */
/* indicator math (used only when the payload does not ship values)     */
/* ------------------------------------------------------------------ */

function ema(values, period) {
  const out = new Array(values.length).fill(null);
  if (values.length < period || period < 1) return out;
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i++) seed += values[i];
  seed /= period;
  out[period - 1] = seed;
  let prev = seed;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function rsi(values, period = 14) {
  const out = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gain = 0, loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  let ag = gain / period, al = loss / period;
  out[period] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    const g = d > 0 ? d : 0, l = d < 0 ? -d : 0;
    ag = (ag * (period - 1) + g) / period;
    al = (al * (period - 1) + l) / period;
    out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  }
  return out;
}

function macd(values, fast = 12, slow = 26, signal = 9) {
  const ef = ema(values, fast), es = ema(values, slow);
  const line = values.map((_, i) => (ef[i] != null && es[i] != null) ? ef[i] - es[i] : null);
  const sig = new Array(values.length).fill(null);
  const first = line.findIndex((v) => v != null);
  if (first >= 0) {
    const se = ema(line.slice(first), signal);
    for (let i = 0; i < se.length; i++) sig[first + i] = se[i];
  }
  const hist = values.map((_, i) => (line[i] != null && sig[i] != null) ? line[i] - sig[i] : null);
  return { macd: line, signal: sig, hist };
}

/* ------------------------------------------------------------------ */
/* sessions (matches engine.analysis.session_context UTC buckets)       */
/* ------------------------------------------------------------------ */

function sessionOf(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'late';
  const h = d.getUTCHours();
  if (h >= 0 && h < 7) return 'asia';
  if (h < 12) return 'london';
  if (h < 16) return 'london_ny_overlap';
  if (h < 21) return 'new_york';
  return 'late';
}

/* ------------------------------------------------------------------ */
/* time axis helpers                                                   */
/* ------------------------------------------------------------------ */

const STRIDE_SEQ = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 120, 180, 240, 360, 480, 720, 1440, 2880, 10080];

function niceStride(n) {
  for (const s of STRIDE_SEQ) if (s >= n) return s;
  return STRIDE_SEQ[STRIDE_SEQ.length - 1];
}

function pad2(n) { return String(n).padStart(2, '0'); }

function fmtTime(ms, spanMs) {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '';
  const mo = pad2(d.getUTCMonth() + 1), da = pad2(d.getUTCDate());
  const hh = pad2(d.getUTCHours()), mi = pad2(d.getUTCMinutes());
  if (spanMs <= 6 * 3600e3) return `${hh}:${mi}`;
  if (spanMs <= 4 * 86400e3) return `${da}/${mo} ${hh}:${mi}`;
  if (spanMs <= 90 * 86400e3) return `${da}/${mo}`;
  return `${d.getUTCFullYear()}-${mo}`;
}

function fmtFull(ms) {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '—';
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/* ------------------------------------------------------------------ */
/* the engine                                                          */
/* ------------------------------------------------------------------ */

export class ChartDeck {
  constructor(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') {
      throw new Error('ChartDeck: a <canvas> element is required');
    }
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dir = 'ltr';
    this.data = null;
    this.showSessions = true;
    this.legendFor = null;
    this.indicators = { ema: [21, 50, 200], rsi: 14, macd: [12, 26, 9], volume: true };
    this._overlays = { zones: true, liquidity: true };

    this._candles = null;
    this._ind = null;
    this._sig = null;
    this._view = null;
    this._hover = null;          // {x,y} css px
    this._pointers = new Map();  // pointerId -> {x,y}
    this._drag = null;
    this._pinch = null;
    this._raf = null;
    this._destroyed = false;
    this._dpr = 1;

    // introspection set during draw()
    this._plot = null;
    this._ticks = [];
    this._tickStep = 1;
    this._priceAxisSide = 'right';
    this._subPanelCount = 0;
    this._candlesDrawn = 0;
    this._tooltipRect = null;
    this._crosshairIndex = null;

    // live-tick state (see setLive / _drawLivePrice)
    this._live = null;           // {price, ts} last seen tick, for the pulse marker
    this._livePulse = 0;         // 0..1 pulse phase, advanced only while animating
    this._flash = null;          // {price, t0, dir} brief flash after a price change
    this._animating = false;     // true while a rAF loop is driving redraws
    this._animUntil = 0;         // timestamp until which the anim loop keeps going
    this._onReadout = null;      // optional callback for external OHLC readouts

    this._onWheel = (e) => this._handleWheel(e);
    this._onPointerDown = (e) => this._handleDown(e);
    this._onPointerMove = (e) => this._handleMove(e);
    this._onPointerUp = (e) => this._handleUp(e);
    this._onPointerLeave = (e) => this._handleLeave(e);
    this._onKeyDown = (e) => this._handleKey(e);
    this._onDblClick = () => this.resetView();

    this._bind();

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      try { this._ro.observe(canvas); } catch { /* detached canvas */ }
    }
  }

  /* ---------------- frozen public API ---------------- */

  setLegend(fn) { this.legendFor = typeof fn === 'function' ? fn : null; }

  setIndicators(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    this.indicators = {
      ema: Array.isArray(cfg.ema) ? cfg.ema.slice() : (cfg.ema === false ? [] : this.indicators.ema),
      rsi: cfg.rsi === false || cfg.rsi == null ? null : cfg.rsi,
      macd: cfg.macd === false || cfg.macd == null ? null : cfg.macd,
      volume: cfg.volume !== false,
    };
    this._ind = null; // force recompute
    this._schedule();
  }

  render(payload, opts = {}) {
    this.data = payload;
    if (opts && opts.dir) this.dir = opts.dir;
    this._prepare();
    this.draw();
  }

  resize() {
    if (this._destroyed) return;
    this.draw();
  }

  destroy() {
    this._destroyed = true;
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
    if (this._ro) { try { this._ro.disconnect(); } catch { /* noop */ } this._ro = null; }
    this._unbind();
    this._pointers.clear();
    this.data = null;
    this._candles = null;
    this._ind = null;
  }

  /* ---------------- introspection (self-check) ---------------- */

  getState() {
    const v = this._view || { start: 0, end: 0 };
    return {
      candles: this._candles ? this._candles.length : 0,
      visible: v.end - v.start,
      start: v.start,
      end: v.end,
      minBars: MIN_BARS,
      maxBars: MAX_BARS,
      candlesDrawn: this._candlesDrawn,
      tickCount: this._ticks.length,
      ticks: this._ticks.slice(),
      subPanels: this._subPanelCount,
      priceAxisSide: this._priceAxisSide,
      tooltipRect: this._tooltipRect ? { ...this._tooltipRect } : null,
      plotRect: this._plot ? { ...this._plot } : null,
      crosshairIndex: this._crosshairIndex,
      livePrice: this._live ? this._live.price : null,
      dpr: this._dpr,
    };
  }

  /* ---------------- view control ---------------- */

  resetView() {
    const n = this._candles ? this._candles.length : 0;
    if (!n) return;
    const count = clamp(DEFAULT_BARS, MIN_BARS, Math.min(MAX_BARS, n));
    this._view = { start: Math.max(0, n - count), end: n };
    this._clampView();
    this.draw();
  }

  setView(start, end, redraw = true) {
    if (!this._candles) return;
    this._view = { start: Math.round(start), end: Math.round(end) };
    this._clampView();
    if (redraw) this.draw(); else this._schedule();
  }

  panBy(amount, redraw = true) {
    if (!this._candles || !this._view) return;
    // `amount` is a fraction of the visible span (the deck passes ±0.12 per key press)
    const v = this._view;
    const vis = v.end - v.start;
    const start = Math.round(v.start + amount * vis);
    this._view = { start, end: start + vis };
    this._clampView();
    if (redraw) this.draw(); else this._schedule();
  }

  /* factor > 1 → more candles (zoom out); factor < 1 → fewer (zoom in) */
  zoomBy(factor, redraw = true) { this.zoomAt(factor, null, redraw); }

  resetZoom() { this.resetView(); }

  setOverlays(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    this._overlays = {
      zones: cfg.zones !== false,
      liquidity: cfg.liquidity !== false,
    };
    this._schedule();
  }

  /* factor > 1 → more candles (zoom out); factor < 1 → fewer (zoom in) */
  zoomAt(factor, xCss, redraw = true) {
    if (!this._candles || !this._view) return;
    const n = this._candles.length;
    const v = this._view;
    const vis = v.end - v.start;
    let next = Math.round(vis * factor);
    next = clamp(next, MIN_BARS, MAX_BARS);
    next = Math.min(next, Math.max(MIN_BARS, n));
    if (next === vis) {
      if (redraw) this.draw(); else this._schedule();
      return;
    }
    const plot = this._plot || this._lastPlot || null;
    const left = plot ? plot.x : 0;
    const w = plot ? plot.w : 1;
    const rel = w > 0 && xCss != null ? clamp((xCss - left) / w, 0, 1) : 0.5;
    const anchor = v.start + rel * vis;
    const start = Math.round(anchor - rel * next);
    this._view = { start, end: start + next };
    this._clampView();
    if (redraw) this.draw(); else this._schedule();
  }

  setCrosshair(xCss, yCss) {
    this._hover = { x: xCss, y: yCss };
    this.draw();
  }

  clearCrosshair() {
    this._hover = null;
    if (this._onReadout) this._onReadout(null);
    this.draw();
  }

  /* ---------------- live ticks ---------------- */

  /* Register a callback that receives the hovered candle (or null when the
     pointer leaves), so the shell can render its own OHLC readout. */
  setReadout(fn) { this._onReadout = typeof fn === 'function' ? fn : null; }

  /* Feed a real-time price. Updates the forming candle's close (and its
     high/low), flashes on change, and starts a short animation loop so the
     live marker pulses. Cheap to call every tick: it only animates when the
     price actually moves. */
  setLive(price, opts = {}) {
    if (!Number.isFinite(price)) return;
    const prev = this._live ? this._live.price : null;
    const changed = prev == null || Math.abs(prev - price) > 1e-9;
    this._live = { price, ts: opts.ts ?? Date.now() };
    if (opts.formCandle !== false) this._applyLiveToFormingCandle(price, opts);
    if (changed && prev != null) {
      this._flash = { price, t0: Date.now(), dir: price >= prev ? 1 : -1 };
    }
    // Keep the pulse running for a short window after the last tick.
    this._startAnim(2400);
  }

  /* Merge a live price into the last (forming) candle so the chart grows in
     place instead of jumping when the next poll lands. */
  _applyLiveToFormingCandle(price, opts = {}) {
    const candles = this._candles;
    if (!candles || !candles.length) return;
    const last = candles[candles.length - 1];
    const barT = opts.barTime;
    // If the live price belongs to a new bar, don't corrupt the old one.
    if (barT && last.t && new Date(barT).getTime() > new Date(last.t).getTime()) return;
    last.c = price;
    if (price > last.h) last.h = price;
    if (price < last.l) last.l = price;
  }

  _startAnim(ms = 700) {
    this._animUntil = Math.max(this._animUntil || 0, Date.now() + ms);
    if (this._animating || this._destroyed) return;
    this._animating = true;
    const raf = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : (cb) => setTimeout(cb, 16);
    const step = () => {
      if (this._destroyed) { this._animating = false; return; }
      this.draw();
      if (Date.now() < (this._animUntil || 0)) raf(step);
      else this._animating = false;
    };
    raf(step);
  }

  /* ---------------- internals: data prep ---------------- */

  _prepare() {
    const d = this.data;
    if (!d || !Array.isArray(d.candles) || d.candles.length < 2) {
      this._candles = null;
      this._ind = null;
      this._view = null;
      this._sig = null;
      return;
    }
    const raw = d.candles;
    const payloadAscending = new Date(raw[0].t).getTime() <= new Date(raw[raw.length - 1].t).getTime();
    const candles = payloadAscending ? raw.slice() : raw.slice().reverse();
    const n = candles.length;
    this._candles = candles;

    const sig = `${n}|${candles[0].t}|${candles[n - 1].t}`;
    if (sig !== this._sig) {
      this._sig = sig;
      const count = clamp(DEFAULT_BARS, MIN_BARS, Math.min(MAX_BARS, n));
      this._view = { start: Math.max(0, n - count), end: n };
    }
    this._clampView();
    if (!this._ind) this._ind = this._computeIndicators(candles, d.indicators, payloadAscending);
  }

  _clampView() {
    const n = this._candles ? this._candles.length : 0;
    if (!n) { this._view = { start: 0, end: 0 }; return; }
    const v = this._view || { start: 0, end: n };
    const minCount = Math.min(MIN_BARS, n);
    let count = clamp(Math.round(v.end - v.start) || minCount, minCount, Math.min(MAX_BARS, n));
    if (n <= MIN_BARS) count = n;
    let start = Math.round(isFinite(v.start) ? v.start : n - count);
    start = clamp(start, 0, Math.max(0, n - count));
    this._view = { start, end: Math.min(n, start + count) };
  }

  _computeIndicators(candles, payloadInd, payloadAscending) {
    const closes = candles.map((k) => +k.c);
    const vols = candles.map((k) => (+k.v || 0));
    const cfg = this.indicators || {};
    const out = { ema: {}, emaPeriods: [], rsi: null, macd: null, volume: vols };
    const toAsc = (arr) => {
      if (!Array.isArray(arr)) return null;
      return payloadAscending ? arr.slice() : arr.slice().reverse();
    };
    const aligned = (a) => (Array.isArray(a) && a.length === candles.length) ? a : null;

    for (const p of (cfg.ema || [])) {
      let a = null;
      if (payloadInd && payloadInd.ema) a = payloadInd.ema[p] ?? payloadInd.ema[String(p)];
      a = aligned(toAsc(a));
      out.ema[p] = a || ema(closes, p);
      out.emaPeriods.push(p);
    }

    if (cfg.rsi) {
      const period = Array.isArray(cfg.rsi) ? (cfg.rsi[0] || 14) : (Number(cfg.rsi) || 14);
      let a = null;
      if (payloadInd && payloadInd.rsi) {
        a = Array.isArray(payloadInd.rsi) ? payloadInd.rsi : payloadInd.rsi.values;
      }
      a = aligned(toAsc(a));
      out.rsi = { period, values: a || rsi(closes, period) };
    }

    if (cfg.macd) {
      const [f, s, g] = Array.isArray(cfg.macd) ? cfg.macd : [12, 26, 9];
      const m = payloadInd && payloadInd.macd;
      if (m && aligned(toAsc(m.macd)) && Array.isArray(m.signal) && m.signal.length === candles.length) {
        out.macd = {
          fast: f, slow: s, sig: g,
          macd: toAsc(m.macd),
          signal: toAsc(m.signal),
          hist: aligned(toAsc(m.hist)) || candles.map((_, i) => {
            const a = toAsc(m.macd)[i], b = toAsc(m.signal)[i];
            return (a != null && b != null) ? a - b : null;
          }),
        };
      } else {
        const r = macd(closes, f, s, g);
        out.macd = { fast: f, slow: s, sig: g, ...r };
      }
    }
    return out;
  }

  /* ---------------- internals: layout & scales ---------------- */

  _viewCandles() {
    if (!this._candles || !this._view) return [];
    return this._candles.slice(this._view.start, this._view.end);
  }

  _priceRange() {
    const d = this.data;
    const view = this._viewCandles();
    let lo = Infinity, hi = -Infinity;
    for (const k of view) { if (k.l < lo) lo = k.l; if (k.h > hi) hi = k.h; }
    if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }

    // overlays that must not clip
    if (this._ind) {
      for (const p of (this._ind.emaPeriods || [])) {
        const arr = this._ind.ema[p];
        for (let i = this._view.start; i < this._view.end; i++) {
          const v = arr && arr[i];
          if (v != null && isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
        }
      }
    }
    const zones = [...(d?.zones?.supports || []), ...(d?.zones?.resistances || [])];
    for (const z of zones) {
      if (z.low < lo) lo = z.low;
      if (z.high > hi) hi = z.high;
    }
    for (const l of (d?.liquidity || [])) {
      if (l.price < lo) lo = l.price;
      if (l.price > hi) hi = l.price;
    }
    if (typeof d?.price === 'number') { if (d.price < lo) lo = d.price; if (d.price > hi) hi = d.price; }

    // setup levels only if they sit within 1.6x the price span (avoid squashing candles)
    const span0 = (hi - lo) || 1;
    const setup = d?.setup;
    if (setup) {
      const levels = [setup.entry, setup.stop_loss, setup.tp1, setup.tp2, setup.tp3]
        .filter((v) => typeof v === 'number' && isFinite(v));
      for (const v of levels) {
        if (v >= lo - span0 * 1.6 && v <= hi + span0 * 1.6) {
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
    }
    const span = (hi - lo) || 1;
    return { lo: lo - span * 0.06, hi: hi + span * 0.06 };
  }

  _layout(w, h, axisW) {
    const rtl = this.dir === 'rtl';
    const plotLeft = rtl ? axisW : PAD.l;
    const plotRight = w - (rtl ? PAD.l : axisW);
    const plotW = Math.max(40, plotRight - plotLeft);

    const keys = [];
    if (this._ind) {
      if (this.indicators.volume) keys.push('volume');
      if (this._ind.rsi) keys.push('rsi');
      if (this._ind.macd) keys.push('macd');
    }
    const avail = h - PAD.t - TIME_H;
    const wanted = keys.reduce((a, k) => a + PANEL_DEF[k] + PANEL_GAP, 0);
    // sub-panels share at most ~45% of the pane budget so the price pane stays dominant
    const budget = Math.min(wanted, Math.max(120, avail * 0.45));
    const scale = clamp(budget / Math.max(1, wanted), 0.4, 1);
    const panelTotal = keys.reduce((a, k) => a + PANEL_DEF[k] * scale + PANEL_GAP, 0);
    const priceH = Math.max(100, avail - panelTotal);

    const panels = [];
    let y = PAD.t + priceH + PANEL_GAP;
    for (const k of keys) {
      const ph = PANEL_DEF[k] * scale;
      panels.push({ key: k, y, h: ph });
      y += ph + PANEL_GAP;
    }
    this._subPanelCount = keys.length;
    this._priceAxisSide = rtl ? 'left' : 'right';
    return { plotLeft, plotRight, plotW, priceTop: PAD.t, priceH, panels, timeY: PAD.t + avail + 4, rtl, axisW };
  }

  /* ---------------- internals: pointer plumbing ---------------- */

  _bind() {
    const c = this.canvas;
    try { c.style.touchAction = 'none'; } catch { /* noop */ }
    if (!c.hasAttribute('tabindex')) c.setAttribute('tabindex', '0');
    c.addEventListener('wheel', this._onWheel, { passive: false });
    c.addEventListener('pointerdown', this._onPointerDown);
    c.addEventListener('pointermove', this._onPointerMove);
    c.addEventListener('pointerup', this._onPointerUp);
    c.addEventListener('pointercancel', this._onPointerUp);
    c.addEventListener('pointerleave', this._onPointerLeave);
    c.addEventListener('keydown', this._onKeyDown);
    c.addEventListener('dblclick', this._onDblClick);
  }

  _unbind() {
    const c = this.canvas;
    c.removeEventListener('wheel', this._onWheel);
    c.removeEventListener('pointerdown', this._onPointerDown);
    c.removeEventListener('pointermove', this._onPointerMove);
    c.removeEventListener('pointerup', this._onPointerUp);
    c.removeEventListener('pointercancel', this._onPointerUp);
    c.removeEventListener('pointerleave', this._onPointerLeave);
    c.removeEventListener('keydown', this._onKeyDown);
    c.removeEventListener('dblclick', this._onDblClick);
  }

  _local(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _handleWheel(e) {
    if (!this._candles) return;
    e.preventDefault();
    const p = this._local(e);
    const factor = Math.exp((e.deltaY > 0 ? 1 : -1) * Math.min(0.35, Math.abs(e.deltaY) / 240 + 0.04));
    this.zoomAt(factor, p.x, false);
    this._hover = p;
    this._schedule();
  }

  _handleDown(e) {
    if (!this._candles) return;
    try { this.canvas.focus({ preventScroll: true }); } catch { /* noop */ }
    const p = this._local(e);
    this._pointers.set(e.pointerId, p);
    if (this._pointers.size === 2) {
      const [a, b] = [...this._pointers.values()];
      this._pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), vis: this._view.end - this._view.start };
      this._drag = null;
    } else if (this._pointers.size === 1) {
      this._drag = { x0: p.x, start: this._view.start, end: this._view.end, moved: false };
      this._hover = p;
      this._schedule();
    }
    if (e.pointerType === 'touch') e.preventDefault();
  }

  _handleMove(e) {
    if (!this._candles) return;
    const p = this._local(e);
    if (this._pointers.has(e.pointerId)) this._pointers.set(e.pointerId, p);

    if (this._pointers.size >= 2 && this._pinch) {
      const [a, b] = [...this._pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const midX = (a.x + b.x) / 2;
      const factor = this._pinch.dist / dist;
      const target = clamp(Math.round(this._pinch.vis * factor), MIN_BARS, MAX_BARS);
      const cur = this._view.end - this._view.start;
      if (target !== cur) this.zoomAt(target / cur, midX, false);
      this._hover = { x: midX, y: (a.y + b.y) / 2 };
      this._schedule();
      return;
    }

    if (this._drag) {
      const plot = this._plot;
      const slot = plot ? plot.w / Math.max(1, this._view.end - this._view.start) : 1;
      const dBars = (p.x - this._drag.x0) / (slot || 1);
      if (Math.abs(p.x - this._drag.x0) > 2) this._drag.moved = true;
      const count = this._drag.end - this._drag.start;
      let start = Math.round(this._drag.start - dBars);
      start = clamp(start, 0, Math.max(0, (this._candles.length) - count));
      this._view = { start, end: start + count };
      this._hover = { x: p.x, y: p.y };
      this._schedule();
      return;
    }

    this._hover = p;
    this._schedule();
  }

  _handleUp(e) {
    this._pointers.delete(e.pointerId);
    if (this._pointers.size < 2) this._pinch = null;
    if (this._pointers.size === 0) this._drag = null;
    if (e.pointerType === 'touch' && this._pointers.size === 0) this._schedule();
  }

  _handleLeave(e) {
    this._pointers.delete(e.pointerId);
    this._drag = null;
    this._pinch = null;
    if (e.pointerType !== 'touch') {
      this._hover = null;
      if (this._onReadout) this._onReadout(null);
      this._schedule();
    }
  }

  _handleKey(e) {
    if (!this._candles) return;
    // Only drive the chart when it is the focused element, and never when a
    // shell-level handler (the deck) has already consumed the key.
    if (typeof document !== 'undefined' && document.activeElement !== this.canvas) return;
    if (e.defaultPrevented) return;
    let handled = true;
    switch (e.key) {
      case 'ArrowLeft': this.panBy(-0.12, false); break;
      case 'ArrowRight': this.panBy(0.12, false); break;
      case '+': case '=': this.zoomBy(1 / 1.25, false); break;
      case '-': case '_': this.zoomBy(1.25, false); break;
      case 'Home': this.setView(0, this._view.end - this._view.start, false); break;
      case 'End': this.resetView(); return;
      case 'Escape': this._hover = null; this._schedule(); break;
      default: handled = false;
    }
    if (handled) { e.preventDefault(); this._schedule(); }
  }

  _schedule() {
    if (this._raf || this._destroyed) return;
    const raf = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : (cb) => setTimeout(cb, 16);
    this._raf = raf(() => { this._raf = null; this.draw(); });
  }

  /* ---------------- draw ---------------- */

  draw() {
    if (this._destroyed) return;
    const c = this.canvas;
    const rect = c.getBoundingClientRect();
    const cssW = Math.max(240, Math.round(rect.width || c.clientWidth || 800));
    const cssH = Math.max(180, Math.round(rect.height || c.clientHeight || 460));
    const dpr = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 3);
    this._dpr = dpr;
    const bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = TOKEN.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    this._plot = null;
    this._tooltipRect = null;
    this._crosshairIndex = null;
    this._ticks = [];
    this._candlesDrawn = 0;

    const d = this.data;
    if (!d || !this._candles || this._candles.length < 2 || !this._view) {
      this._subPanelCount = 0;
      this._empty(cssW, cssH);
      return;
    }

    const range = this._priceRange();
    const { ticks, step } = niceTicks(range.lo, range.hi, 7);
    this._ticks = ticks;
    this._tickStep = step;
    const dec = priceDecimals(step);

    // axis width from the widest label
    ctx.font = PRICE_FONT;
    let axisW = AXIS_MIN;
    for (const t of ticks) axisW = Math.max(axisW, ctx.measureText(t.toFixed(dec)).width + 16);
    axisW = Math.min(axisW, Math.max(AXIS_MIN, cssW * 0.22));

    const L = this._layout(cssW, cssH, axisW);
    const plot = { x: L.plotLeft, y: L.priceTop, w: L.plotW, h: L.priceH };
    this._plot = plot;
    this._lastPlot = plot;

    const n = this._candles.length;
    const vis = this._view.end - this._view.start;
    const slot = L.plotW / Math.max(1, vis);
    const xOf = (i) => L.plotLeft + (i - this._view.start + 0.5) * slot;
    const yOf = (p) => L.priceTop + (range.hi - p) / (range.hi - range.lo) * L.priceH;

    this._drawPricePane(ctx, L, plot, { range, ticks, dec, slot, xOf, yOf, n, vis });
    for (const panel of L.panels) this._drawPanel(ctx, L, panel, { slot, xOf, n });
    this._drawTimeAxis(ctx, L, { xOf, n });
    this._drawCrosshair(ctx, L, plot, { range, slot, xOf, yOf, dec, n });
  }

  _drawPricePane(ctx, L, plot, s) {
    const d = this.data;
    const { range, ticks, dec, slot, xOf, yOf } = s;
    const candles = this._candles;

    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x, plot.y, plot.w, plot.h);
    ctx.clip();

    // session shading — slim top strip only, so it never sits behind candles
    if (this.showSessions) {
      const stripH = Math.max(6, plot.h * 0.06);
      let runStart = this._view.start;
      let cur = sessionOf(candles[runStart].t);
      for (let i = this._view.start + 1; i <= this._view.end; i++) {
        const next = i < this._view.end ? sessionOf(candles[i].t) : null;
        if (next !== cur) {
          const x0 = L.plotLeft + (runStart - this._view.start) * slot;
          const x1 = L.plotLeft + (i - this._view.start) * slot;
          ctx.fillStyle = COL.session[cur] || 'transparent';
          ctx.fillRect(x0, plot.y, x1 - x0, stripH);
          cur = next; runStart = i;
        }
      }
    }

    // support / resistance zones — only the levels that matter
    if (this._overlays.zones && d?.zones) {
      const atr = zoneAtr(d);
      const price = d.tick?.mid ?? d.price;
      const drawZone = (z, kind) => {
        const sup = kind === 'support';
        const yTop = yOf(z.high), yBot = yOf(z.low);
        const y = Math.min(yTop, yBot);
        const hgt = Math.max(2, Math.abs(yBot - yTop));
        // nearest edge to price is the level that matters
        const nearY = (typeof price === 'number')
          ? (Math.abs(price - z.high) <= Math.abs(price - z.low) ? yOf(z.high) : yOf(z.low))
          : y;
        const dir = (typeof price === 'number' && nearY > yOf((z.high + z.low) / 2)) ? 1 : -1;

        // soft gradient fill that fades away from price
        const grad = ctx.createLinearGradient(0, nearY, 0, nearY + dir * (hgt + 18));
        const base = sup ? COL.support : COL.resistance;
        grad.addColorStop(0, base);
        grad.addColorStop(1, hexA(sup ? TOKEN.bull : TOKEN.bear, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(plot.x, Math.min(nearY, nearY + dir * (hgt + 18)), plot.w, Math.abs(hgt + 18));

        // single crisp edge line at the nearest edge
        ctx.strokeStyle = sup ? COL.supportEdge : COL.resistanceEdge;
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.45 + 0.45 * (z.strength ?? 0.5);
        const edgeY = Math.round(nearY) + 0.5;
        ctx.beginPath();
        ctx.moveTo(plot.x, edgeY);
        ctx.lineTo(plot.x + plot.w, edgeY);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // right-edge level label + strength dots
        const dots = strengthDots(z.strength);
        const lvl = (z.high === z.low) ? z.high : (Math.abs(price - z.high) <= Math.abs(price - z.low) ? z.high : z.low);
        const lbl = lvl.toFixed(dec);
        ctx.font = PRICE_FONT;
        ctx.textBaseline = 'middle';
        const dotW = dots * 4;
        const pad = 4;
        const tw = ctx.measureText(lbl).width + dotW + pad * 2;
        const bx = L.rtl ? plot.x + 2 : plot.x + plot.w - tw - 2;
        ctx.fillStyle = hexA(TOKEN.bgDeep, 0.72);
        ctx.fillRect(bx, edgeY - 8, tw, 16);
        ctx.fillStyle = sup ? COL.supportEdge : COL.resistanceEdge;
        if (L.rtl) {
          ctx.textAlign = 'left';
          ctx.fillText(lbl, bx + pad, edgeY);
          for (let k = 0; k < dots; k++) ctx.fillRect(bx + pad + ctx.measureText(lbl).width + 3 + k * 4, edgeY - 1.5, 2.5, 3);
        } else {
          ctx.textAlign = 'left';
          ctx.fillText(lbl, bx + pad, edgeY);
          for (let k = 0; k < dots; k++) ctx.fillRect(bx + pad + ctx.measureText(lbl).width + 3 + k * 4, edgeY - 1.5, 2.5, 3);
        }
      };
      for (const z of selectZones(d.zones.supports, atr)) drawZone(z, 'support');
      for (const z of selectZones(d.zones.resistances, atr)) drawZone(z, 'resistance');
    }

    // grid + price labels
    ctx.font = PRICE_FONT;
    ctx.textBaseline = 'middle';
    for (const t of ticks) {
      const y = Math.round(yOf(t)) + 0.5;
      if (y < plot.y - 1 || y > plot.y + plot.h + 1) continue;
      ctx.strokeStyle = COL.grid;
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke();
      ctx.fillStyle = COL.dim;
      if (L.rtl) { ctx.textAlign = 'right'; ctx.fillText(t.toFixed(dec), plot.x - 6, y); }
      else { ctx.textAlign = 'left'; ctx.fillText(t.toFixed(dec), plot.x + plot.w + 6, y); }
    }

    // candles — 1px minimum gap between bodies at every zoom level
    const bodyW = Math.max(1, Math.min(Math.round(slot * 0.62), 18, Math.max(1, slot - 1)));
    const isForming = (i) => i === this._candles.length - 1;
    let drawn = 0;
    for (let i = this._view.start; i < this._view.end; i++) {
      const k = candles[i];
      const bull = k.c >= k.o;
      const cx = xOf(i);
      const x = Math.round(cx) + 0.5;
      const forming = isForming(i);
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = forming
        ? (bull ? COL.bull : COL.bear)
        : (bull ? COL.bullWick : COL.bearWick);
      const wt = yOf(k.h), wb = yOf(k.l);
      ctx.beginPath();
      ctx.moveTo(x, Math.round(wt) + (forming ? 0 : 0.5));
      ctx.lineTo(x, Math.round(wb) + (forming ? 0 : 0.5));
      ctx.stroke();

      const yo = yOf(k.o), yc = yOf(k.c);
      const top = Math.min(yo, yc);
      const bh = Math.abs(yc - yo);
      const bw = Math.max(1, Math.round(bodyW));
      const bx = Math.round(cx - bw / 2);
      if (bh < 1.2) {
        // doji → 1px outline across the body
        ctx.fillStyle = bull ? COL.bullBody : COL.bearBody;
        ctx.fillRect(bx, Math.round(top), bw, 1);
        ctx.strokeStyle = bull ? COL.bull : COL.bear;
        ctx.strokeRect(bx + 0.5, Math.round(top) + 0.5, Math.max(1, bw - 1), 1);
      } else {
        ctx.fillStyle = bull ? COL.bullBody : COL.bearBody;
        ctx.fillRect(bx, Math.round(top), bw, Math.max(1, Math.round(bh)));
      }
      if (forming) {
        ctx.strokeStyle = hexA(TOKEN.bright, 0.7);
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, Math.round(top) + 0.5, Math.max(1, bw - 1), Math.max(1, Math.round(bh) - 1));
      }
      drawn++;
    }
    this._candlesDrawn = drawn;

    // EMA overlays
    if (this._ind) {
      for (const p of (this._ind.emaPeriods || [])) {
        const arr = this._ind.ema[p];
        if (!arr) continue;
        ctx.strokeStyle = COL.ema[p] || COL.ema.other;
        ctx.lineWidth = p >= 200 ? 1.2 : 1.4;
        ctx.setLineDash([]);
        ctx.beginPath();
        let started = false;
        for (let i = this._view.start; i < this._view.end; i++) {
          const v = arr[i];
          if (v == null || !isFinite(v)) { started = false; continue; }
          const px = xOf(i), py = yOf(v);
          if (!started) { ctx.moveTo(px, py); started = true; } else { ctx.lineTo(px, py); }
        }
        ctx.stroke();
      }
    }

    // liquidity dashes
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.1;
    const liq = this._overlays.liquidity ? (d.liquidity || []).slice(0, 12) : [];
    for (const l of liq) {
      const y = Math.round(yOf(l.price)) + 0.5;
      if (y < plot.y - 2 || y > plot.y + plot.h + 2) continue;
      ctx.strokeStyle = COL.liquidity;
      ctx.globalAlpha = 0.5 + 0.35 * (l.strength ?? 0.5);
      ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.setLineDash([]);

    // liquidity labels (spaced)
    ctx.font = SMALL_FONT;
    ctx.textBaseline = 'middle';
    const placed = [];
    for (const l of liq) {
      const y = yOf(l.price);
      if (y < plot.y + 7 || y > plot.y + plot.h - 7) continue;
      if (placed.some((py) => Math.abs(py - y) < 13)) continue;
      placed.push(y);
      const label = `${String(l.kind || '').replace(/_/g, ' ')} ${l.price.toFixed(dec)}`;
      ctx.fillStyle = COL.tooltipBg;
      const tw = ctx.measureText(label).width;
      const bx = L.rtl ? plot.x + 6 : plot.x + plot.w - tw - 14;
      ctx.fillRect(bx - 4, y - 8, tw + 8, 15);
      ctx.fillStyle = COL.liquidity;
      ctx.textAlign = 'left';
      ctx.fillText(label, bx, y);
    }

    // setup levels (entry / stop / targets)
    this._drawSetupLevels(ctx, L, plot, { yOf, dec });

    // current price line + tag (live, animated when ticks arrive)
    this._drawLivePrice(ctx, L, plot, { yOf, dec, xOf });

    ctx.restore();

    // pane frame
    ctx.strokeStyle = hexA(TOKEN.axis, 0.45);
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.strokeRect(plot.x + 0.5, plot.y + 0.5, plot.w - 1, plot.h - 1);

    this._drawLegend(ctx, L, plot, dec);
  }

  _drawSetupLevels(ctx, L, plot, { yOf, dec }) {
    const setup = this.data?.setup;
    if (!setup) return;
    const items = [
      { v: setup.entry, c: COL.gold, k: 'entry' },
      { v: setup.stop_loss, c: COL.bear, k: 'stop' },
      { v: setup.tp1, c: COL.bull, k: 'tp1' },
      { v: setup.tp2, c: hexA(TOKEN.bull, 0.72), k: 'tp2' },
      { v: setup.tp3, c: hexA(TOKEN.bull, 0.5), k: 'tp3' },
    ].filter((it) => typeof it.v === 'number' && isFinite(it.v));
    if (!items.length) return;
    ctx.font = SMALL_FONT;
    ctx.textBaseline = 'middle';
    ctx.setLineDash([6, 3]);
    ctx.lineWidth = 1.1;
    const placed = [];
    for (const it of items) {
      const y = Math.round(yOf(it.v)) + 0.5;
      if (y < plot.y - 1 || y > plot.y + plot.h + 1) continue;
      ctx.strokeStyle = it.c;
      ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke();
      if (placed.some((p) => Math.abs(p - y) < 12)) continue;
      placed.push(y);
      const label = `${this._label(it.k)} ${it.v.toFixed(dec)}`;
      ctx.fillStyle = hexA(TOKEN.bgDeep, 0.85);
      const tw = ctx.measureText(label).width;
      const bx = L.rtl ? plot.x + 4 : plot.x + plot.w - tw - 12;
      ctx.fillRect(bx - 3, y - 7, tw + 6, 14);
      ctx.fillStyle = it.c;
      ctx.textAlign = 'left';
      ctx.fillText(label, bx, y);
    }
    ctx.setLineDash([]);
  }

  /* Animated current-price line: dashed guide, a pulsing dot on the right
     edge, and a brief directional flash after each tick. Falls back to the
     last candle close when no live tick has arrived yet. */
  _drawLivePrice(ctx, L, plot, { yOf, dec, xOf }) {
    const d = this.data;
    const candles = this._candles;
    let price = this._live ? this._live.price : null;
    if (price == null) {
      price = (typeof d?.tick?.mid === 'number' && d.tick.mid)
        || (typeof d?.price === 'number' ? d.price : null)
        || (candles && candles.length ? candles[candles.length - 1].c : null);
    }
    if (!Number.isFinite(price)) return;
    const y = Math.round(yOf(price)) + 0.5;
    if (y < plot.y - 1 || y > plot.y + plot.h + 1) return;

    // brief flash band after a price change
    if (this._flash) {
      const age = Date.now() - this._flash.t0;
      if (age < 520) {
        const a = (1 - age / 520) * 0.16;
        ctx.fillStyle = hexA(this._flash.dir > 0 ? TOKEN.bull : TOKEN.bear, a);
        ctx.fillRect(plot.x, y - 7, plot.w, 14);
      } else {
        this._flash = null;
      }
    }

    // dashed guide line
    ctx.strokeStyle = COL.gold;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke();
    ctx.setLineDash([]);

    // pulsing marker on the last bar's x-position
    const n = candles ? candles.length : 0;
    if (n > 0 && xOf) {
      const mx = xOf(n - 1);
      if (mx >= plot.x - 2 && mx <= plot.x + plot.w + 2) {
        const phase = (Date.now() % 1600) / 1600;
        const r = 2.6 + phase * 4.2;
        const a = (1 - phase) * 0.5;
        ctx.fillStyle = hexA(TOKEN.gold, a);
        ctx.beginPath(); ctx.arc(mx, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COL.gold;
        ctx.beginPath(); ctx.arc(mx, y, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }

    this._axisTag(ctx, L, plot, y, price.toFixed(2), COL.gold, TOKEN.bgDeep);
  }

  _drawLegend(ctx, L, plot, dec) {
    if (!this._ind) return;
    const parts = [];
    for (const p of (this._ind.emaPeriods || [])) {
      const arr = this._ind.ema[p];
      let last = null;
      for (let i = this._view.end - 1; i >= this._view.start; i--) {
        if (arr && arr[i] != null) { last = arr[i]; break; }
      }
      if (last != null) parts.push({ t: `EMA${p} ${last.toFixed(dec)}`, c: COL.ema[p] || COL.ema.other });
    }
    if (this._ind.rsi) {
      const arr = this._ind.rsi.values;
      for (let i = this._view.end - 1; i >= this._view.start; i--) {
        if (arr && arr[i] != null) { parts.push({ t: `RSI${this._ind.rsi.period} ${arr[i].toFixed(1)}`, c: COL.violet }); break; }
      }
    }
    if (!parts.length) return;
    ctx.font = SMALL_FONT;
    ctx.textBaseline = 'top';
    let x = L.rtl ? plot.x + plot.w - 8 : plot.x + 8;
    ctx.textAlign = L.rtl ? 'right' : 'left';
    for (const part of parts) {
      ctx.fillStyle = part.c;
      ctx.fillText(part.t, x, plot.y + 6);
      const wpx = ctx.measureText(part.t).width + 12;
      x += L.rtl ? -wpx : wpx;
    }
  }

  _axisTag(ctx, L, plot, y, text, fill, textCol) {
    ctx.font = BOLD_FONT;
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width + 10;
    const tagX = L.rtl ? plot.x - tw - 2 : plot.x + plot.w + 2;
    const ty = clamp(y, plot.y + 9, plot.y + plot.h - 9);
    ctx.fillStyle = fill;
    ctx.fillRect(tagX, ty - 9, tw, 18);
    ctx.fillStyle = textCol;
    ctx.textAlign = 'center';
    ctx.fillText(text, tagX + tw / 2, ty + 0.5);
  }

  _drawPanel(ctx, L, panel, s) {
    const { xOf } = s;
    const x = L.plotLeft, w = L.plotW, y0 = panel.y, h = panel.h;
    const plot = { x, y: y0, w, h };
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y0, w, h); ctx.clip();

    ctx.fillStyle = hexA(TOKEN.surface, 0.5);
    ctx.fillRect(x, y0, w, h);

    const slot = w / Math.max(1, this._view.end - this._view.start);
    if (panel.key === 'volume') this._panelVolume(ctx, plot, slot, xOf);
    else if (panel.key === 'rsi') this._panelRsi(ctx, plot, slot, xOf);
    else if (panel.key === 'macd') this._panelMacd(ctx, plot, slot, xOf);
    ctx.restore();

    ctx.strokeStyle = hexA(TOKEN.axis, 0.45);
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.strokeRect(x + 0.5, y0 + 0.5, w - 1, h - 1);
  }

  _panelVolume(ctx, plot, slot, xOf) {
    const vols = this._ind.volume;
    let max = 0;
    for (let i = this._view.start; i < this._view.end; i++) if (vols[i] > max) max = vols[i];
    if (!(max > 0)) max = 1;
    const bw = Math.max(1, Math.min(slot * 0.66, 14));
    for (let i = this._view.start; i < this._view.end; i++) {
      const k = this._candles[i];
      const bull = k.c >= k.o;
      const hgt = (vols[i] / max) * (plot.h - 16);
      const bx = Math.round(xOf(i) - bw / 2);
      ctx.fillStyle = bull ? hexA(TOKEN.bull, 0.5) : hexA(TOKEN.bear, 0.5);
      ctx.fillRect(bx, plot.y + plot.h - 2 - hgt, Math.max(1, Math.round(bw)), Math.max(1, Math.round(hgt)));
    }
    this._panelHeader(ctx, plot, `VOL`, `×${(max / 1000 >= 1 ? (max / 1000).toFixed(1) + 'k' : max.toFixed(0))}`, TOKEN.text);
  }

  _panelRsi(ctx, plot, slot, xOf) {
    const vals = this._ind.rsi.values;
    const yOf = (v) => plot.y + 10 + (1 - v / 100) * (plot.h - 20);
    // guides 30 / 70
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    for (const g of [70, 30]) {
      const y = Math.round(yOf(g)) + 0.5;
      ctx.strokeStyle = g === 70 ? hexA(TOKEN.bear, 0.5) : hexA(TOKEN.bull, 0.5);
      ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke();
    }
    ctx.setLineDash([]);
    const y50 = Math.round(yOf(50)) + 0.5;
    ctx.strokeStyle = COL.grid;
    ctx.beginPath(); ctx.moveTo(plot.x, y50); ctx.lineTo(plot.x + plot.w, y50); ctx.stroke();

    ctx.strokeStyle = COL.violet;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    let started = false;
    for (let i = this._view.start; i < this._view.end; i++) {
      const v = vals[i];
      if (v == null || !isFinite(v)) { started = false; continue; }
      const px = xOf(i), py = yOf(v);
      if (!started) { ctx.moveTo(px, py); started = true; } else { ctx.lineTo(px, py); }
    }
    ctx.stroke();

    ctx.font = SMALL_FONT;
    ctx.fillStyle = COL.dim;
    ctx.textBaseline = 'middle';
    if (this.dir === 'rtl') { ctx.textAlign = 'right'; ctx.fillText('70', plot.x + plot.w - 3, yOf(70)); ctx.fillText('30', plot.x + plot.w - 3, yOf(30)); }
    else { ctx.textAlign = 'left'; ctx.fillText('70', plot.x + 3, yOf(70)); ctx.fillText('30', plot.x + 3, yOf(30)); }

    let last = null;
    for (let i = this._view.end - 1; i >= this._view.start; i--) if (vals[i] != null) { last = vals[i]; break; }
    this._panelHeader(ctx, plot, `RSI ${this._ind.rsi.period}`, last != null ? last.toFixed(1) : '—', COL.violet);
  }

  _panelMacd(ctx, plot, slot, xOf) {
    const m = this._ind.macd;
    let amp = 0;
    for (let i = this._view.start; i < this._view.end; i++) {
      for (const arr of [m.macd, m.signal, m.hist]) {
        const v = arr[i];
        if (v != null && isFinite(v) && Math.abs(v) > amp) amp = Math.abs(v);
      }
    }
    if (!(amp > 0)) amp = 1;
    amp *= 1.15;
    const mid = plot.y + plot.h / 2;
    const yOf = (v) => mid - (v / amp) * (plot.h / 2 - 8);

    // zero line
    ctx.strokeStyle = COL.grid;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(plot.x, Math.round(mid) + 0.5); ctx.lineTo(plot.x + plot.w, Math.round(mid) + 0.5); ctx.stroke();

    // histogram
    const bw = Math.max(1, Math.min(slot * 0.6, 12));
    for (let i = this._view.start; i < this._view.end; i++) {
      const v = m.hist[i];
      if (v == null || !isFinite(v)) continue;
      const y = yOf(v);
      const bx = Math.round(xOf(i) - bw / 2);
      ctx.fillStyle = v >= 0 ? hexA(TOKEN.bull, 0.55) : hexA(TOKEN.bear, 0.55);
      const top = Math.min(y, mid), hh = Math.max(1, Math.abs(y - mid));
      ctx.fillRect(bx, Math.round(top), Math.max(1, Math.round(bw)), Math.round(hh));
    }

    // macd + signal lines
    const line = (arr, col, lw) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      let started = false;
      for (let i = this._view.start; i < this._view.end; i++) {
        const v = arr[i];
        if (v == null || !isFinite(v)) { started = false; continue; }
        const px = xOf(i), py = yOf(v);
        if (!started) { ctx.moveTo(px, py); started = true; } else { ctx.lineTo(px, py); }
      }
      ctx.stroke();
    };
    line(m.signal, COL.violet, 1.2);
    line(m.macd, COL.gold, 1.4);

    let last = null;
    for (let i = this._view.end - 1; i >= this._view.start; i--) if (m.macd[i] != null) { last = m.macd[i]; break; }
    this._panelHeader(ctx, plot, `MACD ${m.fast},${m.slow},${m.sig}`, last != null ? last.toFixed(3) : '—', COL.gold);
  }

  _panelHeader(ctx, plot, title, value, col) {
    ctx.font = SMALL_FONT;
    ctx.textBaseline = 'top';
    const t = `${title} ${value}`;
    if (this.dir === 'rtl') { ctx.textAlign = 'right'; ctx.fillStyle = col; ctx.fillText(t, plot.x + plot.w - 5, plot.y + 3); }
    else { ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.fillText(t, plot.x + 5, plot.y + 3); }
  }

  _drawTimeAxis(ctx, L, s) {
    const { xOf } = s;
    const spanMs = Math.abs(new Date(this._candles[this._view.end - 1].t) - new Date(this._candles[this._view.start].t)) || 1;
    ctx.font = SMALL_FONT;
    ctx.textBaseline = 'top';
    ctx.fillStyle = COL.dim;
    ctx.textAlign = 'center';

    const minGap = ctx.measureText('00/00 00:00').width + 22;
    const target = Math.max(1, Math.floor(L.plotW / minGap));
    const stride = niceStride(Math.ceil((this._view.end - this._view.start) / target));

    let lastRight = -Infinity;
    for (let i = this._view.start; i < this._view.end; i += stride) {
      const dt = new Date(this._candles[i].t);
      if (isNaN(dt.getTime())) continue;
      const lbl = fmtTime(dt.getTime(), spanMs);
      const x = xOf(i);
      const half = ctx.measureText(lbl).width / 2;
      if (x - half < lastRight + 8) continue;
      if (x - half < L.plotLeft - 2 || x + half > L.plotLeft + L.plotW + 2) continue;
      ctx.fillText(lbl, x, L.timeY);
      lastRight = x + half;
    }
  }

  _drawCrosshair(ctx, L, plot, s) {
    if (!this._hover) return;
    const { x, y } = this._hover;
    if (x < L.plotLeft - 2 || x > L.plotLeft + L.plotW + 2) return;

    const slot = L.plotW / Math.max(1, this._view.end - this._view.start);
    let idx = this._view.start + Math.floor((x - L.plotLeft) / slot);
    idx = clamp(idx, this._view.start, this._view.end - 1);
    this._crosshairIndex = idx;
    const k = this._candles[idx];
    const cx = Math.round(s.xOf(idx)) + 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.x, plot.y, plot.w, plot.h);
    ctx.clip();
    ctx.strokeStyle = COL.crosshair;
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, plot.y); ctx.lineTo(cx, plot.y + plot.h); ctx.stroke();
    if (y >= plot.y && y <= plot.y + plot.h) {
      const cy = Math.round(y) + 0.5;
      ctx.beginPath(); ctx.moveTo(plot.x, cy); ctx.lineTo(plot.x + plot.w, cy); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // time bubble on the time axis
    const dt = new Date(k.t);
    const lbl = fmtFull(dt.getTime());
    ctx.font = SMALL_FONT;
    ctx.textBaseline = 'top';
    const tw = ctx.measureText(lbl).width + 10;
    const bx = clamp(cx - tw / 2, L.plotLeft, L.plotLeft + L.plotW - tw);
    ctx.fillStyle = COL.tooltipBg;
    ctx.fillRect(bx, L.timeY - 3, tw, 15);
    ctx.strokeStyle = COL.tooltipBorder;
    ctx.strokeRect(bx + 0.5, L.timeY - 2.5, tw - 1, 14);
    ctx.fillStyle = COL.text;
    ctx.textAlign = 'center';
    ctx.fillText(lbl, bx + tw / 2, L.timeY - 1);

    // price bubble on the axis
    if (y >= plot.y && y <= plot.y + plot.h) {
      const price = s.range.hi - (y - plot.y) / plot.h * (s.range.hi - s.range.lo);
      this._axisTag(ctx, L, plot, Math.round(y) + 0.5, price.toFixed(s.dec), hexA(TOKEN.surface2, 0.96), COL.bright);
    }

    this._drawTooltip(ctx, L, plot, k, s.dec);
    if (this._onReadout) {
      this._onReadout({
        index: idx,
        t: k.t, o: k.o, h: k.h, l: k.l, c: k.c, v: +k.v || 0,
        bull: k.c >= k.o,
        dec: s.dec,
      });
    }
  }

  _drawTooltip(ctx, L, plot, k, dec) {
    const bull = k.c >= k.o;
    const chg = k.c - k.o;
    const pct = k.o ? (chg / k.o) * 100 : 0;
    const rows = [
      { t: fmtFull(new Date(k.t).getTime()), c: COL.bright },
      { t: `O ${k.o.toFixed(dec)}`, c: COL.text },
      { t: `H ${k.h.toFixed(dec)}`, c: COL.text },
      { t: `L ${k.l.toFixed(dec)}`, c: COL.text },
      { t: `C ${k.c.toFixed(dec)}`, c: bull ? COL.bull : COL.bear },
      { t: `V ${(+k.v || 0).toLocaleString('en-US')}`, c: COL.dim },
      { t: `${chg >= 0 ? '+' : ''}${chg.toFixed(dec)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`, c: bull ? COL.bull : COL.bear },
    ];
    ctx.font = SMALL_FONT;
    let wmax = 0;
    for (const r of rows) wmax = Math.max(wmax, ctx.measureText(r.t).width);
    // adapt to the pane so the tooltip can never overflow the plot area
    const lh = clamp(Math.floor((plot.h - 20) / rows.length), 10, 14);
    const w = Math.min(wmax + 18, Math.max(60, plot.w - 8));
    const h = Math.min(rows.length * lh + 12, plot.h - 8);

    const cur = this._hover;
    let bx = cur.x + 14;
    if (bx + w > plot.x + plot.w - 4) bx = cur.x - w - 14;
    bx = clamp(bx, plot.x + 4, Math.max(plot.x + 4, plot.x + plot.w - w - 4));
    let by = clamp(cur.y - h / 2, plot.y + 4, Math.max(plot.y + 4, plot.y + plot.h - h - 4));

    this._tooltipRect = { x: bx, y: by, w, h };

    ctx.fillStyle = COL.tooltipBg;
    ctx.fillRect(bx, by, w, h);
    ctx.strokeStyle = COL.tooltipBorder;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, w, h);
    ctx.clip();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let ty = by + 6 + lh / 2;
    for (const r of rows) {
      ctx.fillStyle = r.c;
      ctx.fillText(r.t, bx + 9, ty);
      ty += lh;
    }
    ctx.restore();
  }

  _empty(w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = COL.dim;
    ctx.font = '13px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('—', w / 2, h / 2);
  }

  _label(key) {
    if (this.legendFor) {
      const v = this.legendFor(key);
      if (v) return v;
    }
    const fallback = { entry: 'Entry', stop: 'Stop', tp1: 'TP1', tp2: 'TP2', tp3: 'TP3' };
    return fallback[key] || key;
  }
}

export default ChartDeck;

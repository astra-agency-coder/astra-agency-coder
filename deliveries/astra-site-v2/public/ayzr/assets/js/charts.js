/* ============================================================
   AYZR Design System — مكتبة الرسوم البيانية (SVG خالص)
   شموع يابانية، خطوط مساحية، أعمدة، دونات — بدون مكتبات خارجية
   ============================================================ */
window.AYZR = window.AYZR || {};
AYZR.chart = (() => {

  /* مولد عشوائي محدد البذرة لثبات الرسوم بين الصفحات */
  const rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
      return (s >>> 0) / 4294967296;
    };
  };

  /* توليد سلسلة سعرية واقعية حول سعر البداية */
  const series = (seed, n = 46, start = 4250, vol = 7, drift = 0.35) => {
    const r = rng(seed * 7919 + 17);
    const out = [];
    let v = start;
    for (let i = 0; i < n; i++) {
      v = Math.max(1, v + (r() - 0.5 + drift) * vol);
      out.push(v);
    }
    return out;
  };

  const svgNS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}) => {
    const e = document.createElementNS(svgNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* ---------- الشموع اليابانية ---------- */
  function candles(container, opts = {}) {
    const seed = opts.seed || 7;
    const n = opts.count || 34;
    const start = opts.start ?? 4218;
    const vol = opts.vol || 9;
    const drift = opts.drift ?? 0.4;
    const endPrice = opts.end ?? 4256.4;
    const grid = opts.grid !== false;
    const markers = opts.markers || null; // {entry, sl, tp1...}

    // سلسلة تنتهي عند endPrice (معايرة على المجموع)
    let closes = series(seed, n, start, vol, drift);
    const diff = endPrice - closes[n - 1];
    closes = closes.map((v, i) => v + diff * (i / (n - 1)));

    const W = 560, H = 230, padT = 14, padB = 18, padL = 8, padR = 8;
    const cw = (W - padL - padR) / n;
    const lo = Math.min(...closes) - vol, hi = Math.max(...closes) + vol;
    const y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);

    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const defs = el('defs');
    const grad = el('linearGradient', { id: 'ayz-glow-' + seed, x1: 0, y1: 0, x2: 0, y2: 1 });
    const s1 = el('stop', { offset: '0%', 'stop-color': css('--gold-500') || '#D9A93F', 'stop-opacity': .28 });
    const s2 = el('stop', { offset: '100%', 'stop-color': css('--gold-500') || '#D9A93F', 'stop-opacity': 0 });
    grad.append(s1, s2); defs.append(grad); svg.append(defs);

    if (grid) {
      for (let i = 1; i < 4; i++) {
        const yy = padT + (i * (H - padT - padB)) / 4;
        svg.append(el('line', { x1: padL, x2: W - padR, y1: yy, y2: yy, stroke: css('--border') || 'rgba(148,163,184,.1)', 'stroke-width': 1, 'stroke-dasharray': '3 5' }));
      }
    }

    const bodyW = Math.max(3, cw * 0.58);
    let prev = closes[0];
    closes.forEach((c, i) => {
      const o = prev; prev = c;
      const up = c >= o;
      const col = up ? (css('--green') || '#22C55E') : (css('--red') || '#F6465D');
      const hO = y(o), hC = y(c);
      const top = Math.min(hO, hC), hgt = Math.max(2, Math.abs(hC - hO));
      const x = padL + i * cw + cw / 2;
      svg.append(el('line', { x1: x, x2: x, y1: y(Math.max(o, c) + vol * 0.42), y2: y(Math.min(o, c) - vol * 0.42), stroke: col, 'stroke-width': 1.1, opacity: .85 }));
      svg.append(el('rect', { x: x - bodyW / 2, y: top, width: bodyW, height: hgt, rx: 1.2, fill: col, opacity: up ? .95 : .92 }));
    });

    // خطوط مستويات (دخول/وقف/أهداف)
    if (markers) {
      const mk = [
        { v: markers.entry, c: css('--gold-400') || '#E9C468', t: 'الدخول' },
        { v: markers.sl, c: css('--red') || '#F6465D', t: 'الوقف' },
        { v: markers.tp1, c: css('--green') || '#22C55E', t: 'TP1' },
        { v: markers.tp2, c: css('--green') || '#22C55E', t: 'TP2' },
      ].filter(m => m.v && m.v > lo && m.v < hi);
      mk.forEach(m => {
        const yy = y(m.v);
        svg.append(el('line', { x1: padL, x2: W - padR, y1: yy, y2: yy, stroke: m.c, 'stroke-width': 1.4, 'stroke-dasharray': '7 5', opacity: .8 }));
        const txt = el('text', { x: W - padR - 4, y: yy - 5, 'text-anchor': 'end', 'font-size': 10.5, fill: m.c, 'font-weight': 600, 'font-family': 'inherit' });
        txt.textContent = m.v.toLocaleString('en-US');
        svg.append(txt);
      });
    }
    container.innerHTML = '';
    container.append(svg);
  }

  /* ---------- خط مساحي (Sparkline) ---------- */
  function sparkline(container, opts = {}) {
    const seed = opts.seed || 5;
    const n = opts.count || 26;
    const up = opts.up !== false;
    const start = opts.start ?? 4200;
    const end = opts.end ?? 4256;
    const vol = opts.vol || 6;

    let vals = series(seed, n, start, vol, up ? 0.5 : -0.5);
    const diff = end - vals[n - 1];
    vals = vals.map((v, i) => v + diff * (i / (n - 1)));

    const W = 150, H = 52, pad = 4;
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const x = (i) => pad + (i / (n - 1)) * (W - 2 * pad);
    const y = (v) => pad + (1 - (v - lo) / (hi - lo || 1)) * (H - 2 * pad);

    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const uid = 'sp' + seed + (up ? 'u' : 'd');
    const defs = el('defs');
    const grad = el('linearGradient', { id: uid, x1: 0, y1: 0, x2: 0, y2: 1 });
    const col = up ? (css('--green') || '#22C55E') : (css('--red') || '#F6465D');
    grad.append(el('stop', { offset: '0%', 'stop-color': col, 'stop-opacity': .30 }));
    grad.append(el('stop', { offset: '100%', 'stop-color': col, 'stop-opacity': 0 }));
    defs.append(grad); svg.append(defs);

    const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    svg.append(el('polygon', { points: `${x(0)},${H - pad} ${pts.join(' ')} ${x(n - 1)},${H - pad}`, fill: `url(#${uid})` }));
    svg.append(el('polyline', { points: pts.join(' '), fill: 'none', stroke: col, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    svg.append(el('circle', { cx: x(n - 1), cy: y(vals[n - 1]), r: 2.6, fill: col }));
    container.innerHTML = '';
    container.append(svg);
  }

  /* ---------- خط مساحي كبير (منحنى الأرباح) ---------- */
  function area(container, opts = {}) {
    const seed = opts.seed || 21;
    const n = opts.count || 40;
    const start = opts.start ?? 0;
    const end = opts.end ?? 3425;
    const vol = opts.vol || 180;
    const labels = opts.labels || null;

    let vals = series(seed, n, start + vol, vol, 0.62);
    const diff = end - vals[n - 1];
    vals = vals.map((v, i) => v + diff * (i / (n - 1)));

    const W = 700, H = 240, padT = 16, padB = labels ? 26 : 14, padL = 10, padR = 10;
    const lo = Math.min(...vals, 0), hi = Math.max(...vals) + vol * 0.4;
    const x = (i) => padL + (i / (n - 1)) * (W - padL - padR);
    const y = (v) => padT + (1 - (v - lo) / (hi - lo || 1)) * (H - padT - padB);

    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const defs = el('defs');
    const grad = el('linearGradient', { id: 'ayz-area', x1: 0, y1: 0, x2: 0, y2: 1 });
    const col = css('--gold-400') || '#E9C468';
    grad.append(el('stop', { offset: '0%', 'stop-color': col, 'stop-opacity': .32 }));
    grad.append(el('stop', { offset: '100%', 'stop-color': col, 'stop-opacity': 0 }));
    defs.append(grad); svg.append(defs);

    for (let i = 1; i < 4; i++) {
      const yy = padT + (i * (H - padT - padB)) / 4;
      svg.append(el('line', { x1: padL, x2: W - padR, y1: yy, y2: yy, stroke: css('--border') || 'rgba(148,163,184,.1)', 'stroke-width': 1 }));
    }

    const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    svg.append(el('polygon', { points: `${x(0)},${H - padB} ${pts.join(' ')} ${x(n - 1)},${H - padB}`, fill: 'url(#ayz-area)' }));
    svg.append(el('polyline', { points: pts.join(' '), fill: 'none', stroke: col, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    // نقطة النهاية مع توهج
    svg.append(el('circle', { cx: x(n - 1), cy: y(vals[n - 1]), r: 5, fill: col, opacity: .25 }));
    svg.append(el('circle', { cx: x(n - 1), cy: y(vals[n - 1]), r: 3, fill: col }));

    if (labels) {
      labels.forEach((lab, i) => {
        const t = el('text', { x: x(Math.round((i / (labels.length - 1)) * (n - 1))), y: H - 6, 'text-anchor': 'middle', 'font-size': 10.5, fill: css('--text-3') || '#66718B' });
        t.textContent = lab;
        svg.append(t);
      });
    }
    container.innerHTML = '';
    container.append(svg);
  }

  /* ---------- أعمدة ---------- */
  function bars(container, opts = {}) {
    const data = opts.data || [];
    const labels = opts.labels || [];
    const W = 700, H = 230, padT = 14, padB = labels.length ? 26 : 14, padL = 10, padR = 10;
    const hi = Math.max(...data.map(d => Math.abs(d.value ?? d))) * 1.15 || 1;
    const n = data.length;
    const slot = (W - padL - padR) / n;
    const bw = Math.min(30, slot * 0.52);

    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const base = H - padB;
    svg.append(el('line', { x1: padL, x2: W - padR, y1: base, y2: base, stroke: css('--border-2') || 'rgba(148,163,184,.2)', 'stroke-width': 1 }));

    data.forEach((d, i) => {
      const v = d.value ?? d;
      const neg = v < 0;
      const col = d.color || (neg ? (css('--red') || '#F6465D') : (css('--green') || '#22C55E'));
      const h = (Math.abs(v) / hi) * (H - padT - padB);
      const x = padL + i * slot + (slot - bw) / 2;
      const r = el('rect', { x, y: neg ? base : base - h, width: bw, height: Math.max(2, h), rx: 5, fill: col, opacity: .92 });
      r.classList.add('bar-anim'); r.style.transformOrigin = `0 ${neg ? '100%' : '0'}`;
      r.style.transformBox = 'fill-box';
      svg.append(r);
      if (labels[i]) {
        const t = el('text', { x: x + bw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 10, fill: css('--text-3') || '#66718B' });
        t.textContent = labels[i];
        svg.append(t);
      }
    });
    container.innerHTML = '';
    container.append(svg);
  }

  /* ---------- دونات ---------- */
  function donut(container, opts = {}) {
    const data = opts.data || []; // [{value,color,label}]
    const size = opts.size || 170, thick = opts.thick || 24;
    const total = data.reduce((s, d) => s + d.value, 0) || 1;
    const R = (size - thick) / 2, C = size / 2, circ = 2 * Math.PI * R;

    const svg = el('svg', { viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true', style: `max-width:${size}px` });
    svg.append(el('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: css('--bg-4') || '#151D31', 'stroke-width': thick }));
    let acc = 0;
    data.forEach(d => {
      const frac = d.value / total;
      const seg = el('circle', {
        cx: C, cy: C, r: R, fill: 'none',
        stroke: d.color || '#D9A93F', 'stroke-width': thick,
        'stroke-dasharray': `${(frac * circ - 2).toFixed(1)} ${(circ - frac * circ + 2).toFixed(1)}`,
        'stroke-dashoffset': (-acc * circ).toFixed(1),
        transform: `rotate(-90 ${C} ${C})`, 'stroke-linecap': 'butt',
      });
      seg.classList.add('donut-anim');
      svg.append(seg);
      acc += frac;
    });
    container.innerHTML = '';
    container.append(svg);
  }

  /* ---------- حلقة تقدم ---------- */
  function ring(container, opts = {}) {
    const pct = Math.max(0, Math.min(100, opts.pct ?? 0));
    const size = opts.size || 84, thick = opts.thick || 9;
    const R = (size - thick) / 2, C = size / 2, circ = 2 * Math.PI * R;
    const col = opts.color || (css('--gold-400') || '#E9C468');
    const svg = el('svg', { viewBox: `0 0 ${size} ${size}`, style: `max-width:${size}px` });
    svg.append(el('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: css('--bg-4') || '#151D31', 'stroke-width': thick }));
    const seg = el('circle', {
      cx: C, cy: C, r: R, fill: 'none', stroke: col, 'stroke-width': thick, 'stroke-linecap': 'round',
      'stroke-dasharray': `${(pct / 100) * circ} ${circ}`, transform: `rotate(-90 ${C} ${C})`,
    });
    seg.classList.add('donut-anim');
    svg.append(seg);
    const txt = el('text', { x: C, y: C + 4, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: css('--text-1') || '#F5F7FC' });
    txt.textContent = pct + '%';
    svg.append(txt);
    container.innerHTML = '';
    container.append(svg);
  }

  return { candles, sparkline, area, bars, donut, ring, series };
})();

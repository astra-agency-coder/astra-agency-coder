'use strict';
/** رسوم SVG خالصة (بلا مكتبات خارجية): خط/منطقة، دونات، أعمدة — متوافقة مع الوضعين. */

const NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  return e;
}

function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#2E8BFF'; }

/** خط زمني مع تدرج منطقة. data: [{label, value}] */
export function lineChart(data, { height = 220, color, area = true, yFmt = (v) => v } = {}) {
  const w = 600, h = height, pad = { t: 14, r: 10, b: 26, l: 44 };
  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, class: 'chart-wrap', preserveAspectRatio: 'none', style: 'height:' + h + 'px' });
  if (!data.length) return svg;
  const vals = data.map(d => d.value);
  const max = Math.max(...vals, 1), min = Math.min(...vals, 0);
  const X = (i) => pad.l + (i * (w - pad.l - pad.r)) / Math.max(1, data.length - 1);
  const Y = (v) => pad.t + (1 - (v - min) / Math.max(1e-9, max - min)) * (h - pad.t - pad.b);
  const c = color || cssVar('--neon');
  // شبكة
  for (let g = 0; g <= 3; g++) {
    const yv = min + ((max - min) * g) / 3, y = Y(yv);
    svg.appendChild(svgEl('line', { x1: pad.l, x2: w - pad.r, y1: y, y2: y, stroke: 'currentColor', opacity: .08, style: 'color:var(--text)' }));
    svg.appendChild(svgEl('text', { x: pad.l - 6, y: y + 3.5, 'text-anchor': 'end', 'font-size': 9, fill: 'currentColor', opacity: .5, style: 'color:var(--text3)' }, yFmt(Math.round(yv * 100) / 100)));
  }
  const pts = data.map((d, i) => `${X(i)},${Y(d.value)}`);
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  const defs = svgEl('defs', {}, svgEl('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 },
    svgEl('stop', { offset: '0%', 'stop-color': c, 'stop-opacity': .3 }),
    svgEl('stop', { offset: '100%', 'stop-color': c, 'stop-opacity': 0 })));
  svg.appendChild(defs);
  if (area) svg.appendChild(svgEl('polygon', { points: `${pad.l},${Y(min)} ${pts.join(' ')} ${w - pad.r},${Y(min)}`, fill: `url(#${id})` }));
  svg.appendChild(svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: c, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  data.forEach((d, i) => {
    if (data.length <= 26) svg.appendChild(svgEl('circle', { cx: X(i), cy: Y(d.value), r: 3, fill: c }));
    if (i % Math.ceil(data.length / 8) === 0) svg.appendChild(svgEl('text', { x: X(i), y: h - 8, 'text-anchor': 'middle', 'font-size': 9, fill: 'currentColor', opacity: .55, style: 'color:var(--text3)' }, d.label));
  });
  return svg;
}

/** دونات للتوزيعات. data: [{label, value, color?}] */
export function donutChart(data, { size = 190, centerLabel, centerValue } = {}) {
  const svg = svgEl('svg', { viewBox: `0 0 ${size} ${size}`, style: `width:${size}px;height:${size}px;display:block;margin:auto` });
  const total = data.reduce((a, d) => a + d.value, 0);
  const R = size / 2 - 16, C = size / 2, sw = 24;
  const palette = [cssVar('--neon'), cssVar('--gold'), cssVar('--purple'), cssVar('--green'), cssVar('--red'), cssVar('--cyan'), cssVar('--orange')];
  let acc = 0;
  const circ = 2 * Math.PI * R;
  svg.appendChild(svgEl('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: 'currentColor', opacity: .1, 'stroke-width': sw, style: 'color:var(--text)' }));
  data.forEach((d, i) => {
    if (!d.value) return;
    const frac = d.value / total;
    const seg = svgEl('circle', { cx: C, cy: C, r: R, fill: 'none', stroke: d.color || palette[i % palette.length], 'stroke-width': sw,
      'stroke-dasharray': `${frac * circ} ${circ}`, 'stroke-dashoffset': -acc * circ, transform: `rotate(-90 ${C} ${C})`, 'stroke-linecap': 'butt' });
    svg.appendChild(seg); acc += frac;
  });
  const t1 = svgEl('text', { x: C, y: C - 4, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: 'currentColor', style: 'color:var(--text);font-family:var(--mono)' }, centerValue ?? total.toLocaleString('ar'));
  const t2 = svgEl('text', { x: C, y: C + 18, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor', opacity: .6, style: 'color:var(--text3)' }, centerLabel ?? '');
  svg.append(t1, t2);
  return svg;
}

/** أعمدة. data: [{label, value, color?}] */
export function barChart(data, { height = 220, yFmt = (v) => v } = {}) {
  const w = 600, h = height, pad = { t: 14, r: 10, b: 26, l: 44 };
  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, class: 'chart-wrap', preserveAspectRatio: 'none', style: 'height:' + h + 'px' });
  if (!data.length) return svg;
  const max = Math.max(...data.map(d => d.value), 1);
  const bw = (w - pad.l - pad.r) / data.length * 0.55;
  const gap = (w - pad.l - pad.r) / data.length;
  for (let g = 0; g <= 3; g++) {
    const yv = (max * g) / 3, y = pad.t + (1 - g / 3) * (h - pad.t - pad.b);
    svg.appendChild(svgEl('line', { x1: pad.l, x2: w - pad.r, y1: y, y2: y, stroke: 'currentColor', opacity: .08, style: 'color:var(--text)' }));
    svg.appendChild(svgEl('text', { x: pad.l - 6, y: y + 3.5, 'text-anchor': 'end', 'font-size': 9, fill: 'currentColor', opacity: .5, style: 'color:var(--text3)' }, yFmt(Math.round(yv * 100) / 100)));
  }
  data.forEach((d, i) => {
    const bh = (d.value / max) * (h - pad.t - pad.b);
    const x = pad.l + i * gap + (gap - bw) / 2, y = h - pad.b - bh;
    const gradId = 'b' + i + Math.random().toString(36).slice(2, 6);
    svg.appendChild(svgEl('defs', {}, svgEl('linearGradient', { id: gradId, x1: 0, y1: 0, x2: 0, y2: 1 },
      svgEl('stop', { offset: '0%', 'stop-color': d.color || cssVar('--neon'), 'stop-opacity': .95 }),
      svgEl('stop', { offset: '100%', 'stop-color': d.color || cssVar('--neon'), 'stop-opacity': .25 }))));
    svg.appendChild(svgEl('rect', { x, y, width: bw, height: Math.max(2, bh), rx: 4, fill: `url(#${gradId})` }));
    if (i % Math.ceil(data.length / 8) === 0) svg.appendChild(svgEl('text', { x: x + bw / 2, y: h - 8, 'text-anchor': 'middle', 'font-size': 9, fill: 'currentColor', opacity: .55, style: 'color:var(--text3)' }, d.label));
  });
  return svg;
}

export function legend(items) {
  return el('div', { class: 'chart-legend' }, items.map(i => el('span', { class: 'li' }, el('i', { style: `background:${i.color || 'var(--neon)'}` }), i.label)));
}
import { el } from './ui.js';

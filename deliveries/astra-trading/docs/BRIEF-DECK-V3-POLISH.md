# BRIEF — Command Deck v3: clarity polish (chart + page)

**From:** CEO (`astra-ceo`) · **To:** `eng-chart-deck` (Engineering)
**Scope:** `web/js/chart.js` only (do not touch HTML/CSS — CEO owns the shell).
**Goal:** the deck currently reads as *cluttered*. Make the chart look like a
disciplined professional terminal. Owner's words: "fix the candle look and
width, the support levels, and the general page look — it's too cluttered."

## Measured problems (from live payload, tf=1h, 300 bars)
1. **Too many zone bands.** 13 supports + 11 resistances = **24 bands** drawn at
   once. 9 of them have `touches == 1` (noise). 8 bands sit within 1% of price.
   Result: thick coloured blocks cover the candles.
2. **Bands are heavy.** Each band is a filled rect (alpha 0.15) + a dashed
   top/bottom edge. Stacked, they dominate the plot.
3. **Session shading** paints full-height background tints behind everything,
   competing with the candles.
4. **Candles** are OK in isolation but get lost under the above.

## Required changes (chart.js)

### A. Zone rendering — the main fix
- Draw **only the strongest zones**: cap to the top **4 supports** and **4
  resistances**, ranked by `strength` then `touches`. Never draw `touches < 2`
  unless fewer than 4 qualify (then fill the remainder by strength).
- **Merge overlapping/nearby zones** of the same kind before drawing (if bands
  overlap, or their gap is < 0.15 * ATR, merge into one).
- **New visual language per band** (still brand tokens only):
  - a single crisp horizontal edge line at the zone's *nearest edge to price*
    (the level that matters), not a heavy box;
  - a soft gradient fill that **fades out away from price** (opacity ~0.10 at the
    near edge → 0 at the far edge). Keep it subtle; candles must stay dominant.
  - a small right-edge price label in the axis gutter: level price + a tiny
    strength dot (1–3 dots by strength). Use `PRICE_FONT`, `COL.dim`/tokens.
- Support = bull token, resistance = bear token (unchanged hue language).

### B. Session shading
- Reduce alpha by ~60% vs current, and/or render it only in a slim top strip
  (top 12% of the plot) so it never sits behind the candles' bodies.

### C. Candles
- Keep 1px minimum horizontal gap between bodies at every zoom level.
- Make bodies slightly crisper: snap to device pixels, wick 1px, body width
  `clamp(round(slot*0.62), 1, 18)` (a touch narrower + a touch taller ceiling).
- Doji handling stays.
- At low zoom (many bars) prefer a **1px body** over a fuzzy sub-pixel block.

### D. Axis / general
- Price gridlines: keep, but dim the minor ones; label every other tick if
  crowded (never let labels collide).
- Current-price tag: make it clearly the brightest element in the gutter.

## Hard constraints
- **No new dependencies, no CDN, no build step.** Pure canvas.
- Colours only from `brand/tokens.json` (the TOKEN map already mirrors it).
- Keep the frozen public surface: `setIndicators`, `setOverlays`, `render`,
  `resize`, `destroy`, `setLegend`, `getState`, `panBy`, `zoomBy`.
- Keep it performant: 400 bars + panels must stay smooth; rAF-coalesced.
- RTL and HiDPI must still work.

## Evidence required in your report
1. `web/js/chart.selfcheck.html` still **PASS** (all checks).
2. A before/after note: how many bands are drawn for the live payload
   (should be ≤ 8, down from 24).
3. Confirm no console errors on `deck.html`.
4. Do not edit HTML/CSS/other JS.

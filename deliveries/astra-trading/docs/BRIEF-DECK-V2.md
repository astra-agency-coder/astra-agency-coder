# Astra Trading — Command Deck v2: engineering brief

Status: **approved by CEO** · Owner directive: the candle chart and the backend
must be genuinely advanced, not a mockup. Owner is not to be asked for routine
direction.

## Non-negotiables

1. **No fake data, ever.** If a data source fails, show an honest error state.
   Never invent candles, prices, or performance numbers.
2. **Zero new runtime dependencies in the browser.** The chart stays hand-written
   `<canvas>` — no charting library, no CDN. This is a deliberate moat (works
   offline, no supply-chain risk, full control of the look).
3. **Brand tokens only.** Colours come from `brand/tokens.json`. Bull `#16C79A`,
   bear `#FF4D6D`, gold `#E8C766`. Never hardcode a new colour.
4. **RTL is a first-class citizen.** Arabic must be correct, not mirrored blindly:
   price axis stays LTR, numerals stay LTR, layout direction flips.
5. **Accessibility.** Canvas needs a real text alternative; every control needs a
   keyboard path and a visible focus ring.
6. **Tests.** Any engine change ships with a test that runs without network.

## File ownership (avoid conflicts — do not edit another agent's files)

| Workstream | Owner | Files (exclusive) |
|---|---|---|
| Chart engine | chart agent | `web/js/chart.js`, `web/js/chart.selfcheck.html` |
| Indicators + API | backend agent | `engine/indicators.py`, `engine/test_indicators.py`, `api/app.py` |
| Deck shell + CSS + integration | CEO | `web/deck.html`, `web/assets/styles.css`, `web/js/app.js`, `web/js/i18n.js` |

## Chart engine contract (frozen interface)

`web/js/chart.js` exports `class ChartDeck`. The deck calls exactly these methods:

```js
const chart = new ChartDeck(canvasEl);
chart.setLegend((key) => label);        // i18n for on-canvas labels
chart.setIndicators({ ema: [21,50,200], rsi: 14, macd: [12,26,9], volume: true });
chart.render(analysisPayload, { dir: 'ltr' | 'rtl' });
chart.resize();
chart.destroy();
```

`analysisPayload` is the existing `/api/analysis` JSON plus optional
`indicators` (see backend contract). Required fields already present:
`candles[] {t,o,h,l,c,v}`, `price`, `zones{supports[],resistances[]}`,
`liquidity[]`, `atr`, `bias`, `session`.

### Required capabilities (all must actually work)

- **Zoom**: mouse wheel and pinch → change visible candle count, anchored to the
  cursor. Clamp to [30, 400] candles.
- **Pan**: drag left/right over history; drag also works with touch.
- **Crosshair + OHLC tooltip** on hover and on touch, snapping to the nearest
  candle; tooltip must not overflow the plot area.
- **Auto price axis**: "nice" tick steps (1/2/5 × 10ⁿ), never more than ~7 ticks,
  labels right-aligned on the correct side per direction.
- **Time axis**: adapts label density to the visible span (minutes → hours →
  dates), no overlapping labels.
- **Candles**: crisp 1px wicks, bodies ≥1px, subtle outline for doji, and a
  distinct look for the newest (forming) candle.
- **Overlays**: EMA lines, support/resistance bands, liquidity dashes,
  session shading, current-price line with a price tag, entry/stop/target lines
  when a setup is present.
- **Sub-panels**: volume histogram, RSI(14) with 30/70 guides, MACD(12,26,9)
  with histogram — each in its own pane below the price pane, sharing the x-axis.
- **Performance**: 60fps while panning with 400 candles; no layout thrash
  (resize via ResizeObserver, redraw in requestAnimationFrame, coalesce moves).
- **HiDPI**: correct on devicePixelRatio up to 3.

### Self-check page

`web/js/chart.selfcheck.html` renders the chart against a bundled fixture and
prints PASS/FAIL lines for: candle count drawn, zoom clamp, pan clamp, tick
count ≤ 7, tooltip inside bounds, RTL axis side, sub-panel count. It must run
offline and exit visibly with an overall verdict.

## Backend contract

Add to `api/app.py`:

- `GET /api/indicators?tf=&symbol=` → `{symbol,timeframe,ema:{21:[],50:[],200:[]},rsi:{period:14,values:[]},macd:{macd:[],signal:[],hist:[]},atr:[]}`.
  Values are `null` where the indicator is not yet defined (warm-up period).
- `GET /api/candles?tf=&symbol=&count=` → the raw OHLCV array only (for the chart
  to page history without recomputing analysis).
- `GET /api/health/sources` → per-source status (name, ok, latency_ms,
  last_ok_iso, consecutive_failures) so the deck can show real provenance.
- Extend `/api/analysis` to include `indicators` so one request powers the whole
  deck.

`engine/indicators.py` must implement EMA, SMA, RSI (Wilder), MACD, ATR, and
volume MA with correct warm-up semantics, and ship `engine/test_indicators.py`
with hand-computed expected values (no network).

## Definition of done

- All tests pass (`python3 ops/tests/run_tests.py`, `engine/test_*.py`,
  `api/test_api.py`).
- `chart.selfcheck.html` prints PASS on every line.
- The deck loads, charts gold, zooms, pans, shows tooltips, and switches
  language without a JS error (checked with Playwright, console must be clean).
- No new browser dependency; no invented data.

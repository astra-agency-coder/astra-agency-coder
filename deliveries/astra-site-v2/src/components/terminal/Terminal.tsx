"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TerminalChart, { type TerminalChartHandle, type ChartReadout } from "./TerminalChart";
import { useTerminalFeed } from "@/lib/useTerminalFeed";
import { TIMEFRAMES, type Analysis, type Timeframe, type Zone } from "@/lib/terminal-types";
import type { TerminalDict } from "@/lib/terminal-dictionaries";
import type { ChartIndicators, ChartOverlays } from "@/lib/chart-engine";

const fmt = (n: number | undefined | null, d = 2) =>
  typeof n === "number" && Number.isFinite(n)
    ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })
    : "—";

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
const dirClass = (v: number) => (v > 0.001 ? "up" : v < -0.001 ? "down" : "flatc");

/** Returns "up" | "down" briefly whenever `value` changes, else "". */
function useFlash(value: number | undefined | null): "up" | "down" | "" {
  const [flash, setFlash] = useState<"up" | "down" | "">("");
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (typeof value !== "number" || !Number.isFinite(value)) return;
    if (prev.current != null && value !== prev.current) {
      setFlash(value > prev.current ? "up" : "down");
      const id = window.setTimeout(() => setFlash(""), 620);
      prev.current = value;
      return () => window.clearTimeout(id);
    }
    prev.current = value;
  }, [value]);
  return flash;
}

function nearest(zones: Zone[] | undefined, price: number, side: "below" | "above"): Zone | null {
  if (!zones?.length) return null;
  const mid = (z: Zone) => (z.low + z.high) / 2;
  const pool = zones.filter((z) => (side === "below" ? mid(z) <= price : mid(z) >= price));
  const list = pool.length ? pool : zones;
  return list.reduce((best, z) => (Math.abs(mid(z) - price) < Math.abs(mid(best) - price) ? z : best));
}

export default function Terminal({
  locale,
  dict,
  initial,
}: {
  locale: string;
  dict: TerminalDict;
  initial: Analysis | null;
}) {
  const [tf, setTf] = useState<Timeframe>("1h");
  const [indicators, setIndicators] = useState<ChartIndicators>({
    ema: [21, 50, 200],
    rsi: 14,
    macd: null,
    volume: true,
  });
  const [overlays, setOverlays] = useState<ChartOverlays>({ zones: true, liquidity: true });
  const [showSessions, setShowSessions] = useState(true);
  const [readout, setReadout] = useState<ChartReadout>(null);
  const chartRef = useRef<TerminalChartHandle | null>(null);

  const feed = useTerminalFeed(tf, tf === "1h" ? initial : null);
  const d = feed.data;
  const q = feed.quote;
  const t = dict;
  const rtl = locale === "ar";

  // Push real-time ticks into the chart so the forming candle and the live
  // price line move between the slower analysis polls.
  const livePrice = feed.quote?.mid;
  useEffect(() => {
    if (typeof livePrice === "number") chartRef.current?.setLive(livePrice, { ts: Date.now() });
  }, [livePrice]);

  const legendFor = useCallback(
    (key: string) =>
      ({
        candles: t.chart.legendCandles,
        support: t.chart.legendSupport,
        resistance: t.chart.legendResistance,
        liquidity: t.chart.legendLiquidity,
        price: t.chart.legendPrice,
        session: t.chart.legendSession,
      })[key] ?? key,
    [t],
  );

  const price = feed.quote?.mid ?? d?.tick?.mid ?? d?.price ?? 0;
  const prev = d?.candles?.[1]?.c ?? price;
  const chg = price - prev;
  const chgPct = pct(price, prev);
  const sup = useMemo(() => nearest(d?.zones?.supports, price, "below"), [d, price]);
  const res = useMemo(() => nearest(d?.zones?.resistances, price, "above"), [d, price]);
  const biasDir = (d?.bias?.direction ?? "neutral").toLowerCase();
  const biasLabel = biasDir === "long" || biasDir === "bullish" ? t.setup.long : biasDir === "short" || biasDir === "bearish" ? t.setup.short : t.setup.neutral;

  const hi = d?.tick?.high ?? 0;
  const lo = d?.tick?.low ?? 0;
  const rangePos = hi > lo ? Math.max(0, Math.min(1, (price - lo) / (hi - lo))) : 0.5;

  const toggleInd = (k: keyof ChartIndicators) =>
    setIndicators((s) => {
      if (k === "ema") return { ...s, ema: s.ema?.length ? [] : [21, 50, 200] };
      if (k === "volume") return { ...s, volume: !s.volume };
      if (k === "rsi") return { ...s, rsi: s.rsi ? null : 14 };
      if (k === "macd") return { ...s, macd: s.macd ? null : [12, 26, 9] };
      return s;
    });

  const updated = feed.updatedAt ? feed.updatedAt.replace("T", " ").slice(0, 16) : "—";
  const pxFlash = useFlash(price);

  // OHLC readout: the hovered candle while the pointer is over the chart,
  // otherwise the forming (last) candle — which the live tick keeps updating.
  const lastCandle = d?.candles?.[d.candles.length - 1];
  const ohlc = readout ?? (lastCandle
    ? { index: -1, t: lastCandle.t, o: lastCandle.o, h: lastCandle.h, l: lastCandle.l, c: lastCandle.c, v: lastCandle.v, bull: lastCandle.c >= lastCandle.o, dec: 2 }
    : null);
  const ohlcTime = ohlc?.t ? ohlc.t.replace("T", " ").replace("Z", "").slice(0, 16) : "—";

  return (
    <div className="term" dir={rtl ? "rtl" : "ltr"}>
      {/* ── top instrument bar ─────────────────────────────── */}
      <header className="term__bar">
        <div className="term__id">
          <span className="term__sym mono">XAUUSD</span>
          <span className="term__exch mono">OTC · {t.panels.instrument}</span>
        </div>

        <div className="term__px">
          <span className={`term__last mono ${dirClass(chg)}${pxFlash ? ` flash flash--${pxFlash}` : ""}`}>{fmt(price)}</span>
          <span className={`term__chg mono ${dirClass(chg)}`}>
            {chg >= 0 ? "+" : ""}{fmt(chg)} ({chg >= 0 ? "+" : ""}{fmt(chgPct)}%)
          </span>
        </div>

        <div className="term__tfs" role="group" aria-label={t.tf.label}>
          {TIMEFRAMES.map((k) => (
            <button
              key={k}
              type="button"
              className="tbtn"
              aria-pressed={tf === k}
              onClick={() => setTf(k)}
            >
              {t.tf[k]}
            </button>
          ))}
        </div>

        <div className="term__status">
          <span className={`dot ${feed.live ? "dot--live" : "dot--stale"}`} aria-hidden="true" />
          <span className="mono term__statetxt">
            {feed.loading && !d ? t.status.connecting : feed.live ? t.status.live : t.status.snapshot}
          </span>
          <span className="mono term__updated">{t.status.updated.replace("{t}", updated)}</span>
          {feed.error && (
            <button type="button" className="tbtn tbtn--retry mono" onClick={feed.retry}>
              {t.common.retry}
            </button>
          )}
        </div>
      </header>

      <div className="term__grid">
        {/* ── main column ─────────────────────────────────── */}
        <div className="term__main">
          <section className="panel panel--chart">
            <div className="panel__bar">
              <span className="panel__title mono">{t.chart.title}</span>
              <span className="panel__sep" aria-hidden="true" />
              <div className="tbgroup" role="group" aria-label={t.chart.zoomIn}>
                <button className="tbtn" type="button" title={t.chart.zoomOut} aria-label={t.chart.zoomOut} onClick={() => chartRef.current?.zoomOut()}>−</button>
                <button className="tbtn" type="button" title={t.chart.zoomReset} aria-label={t.chart.zoomReset} onClick={() => chartRef.current?.resetZoom()}>⌖</button>
                <button className="tbtn" type="button" title={t.chart.zoomIn} aria-label={t.chart.zoomIn} onClick={() => chartRef.current?.zoomIn()}>+</button>
              </div>
              <span className="tbsep" aria-hidden="true" />
              <div className="tbgroup">
                <button className="tbtn tbtn--tog" type="button" aria-pressed={!!indicators.ema?.length} onClick={() => toggleInd("ema")}>{t.ind.ema}</button>
                <button className="tbtn tbtn--tog" type="button" aria-pressed={!!indicators.volume} onClick={() => toggleInd("volume")}>{t.ind.volume}</button>
                <button className="tbtn tbtn--tog" type="button" aria-pressed={!!indicators.rsi} onClick={() => toggleInd("rsi")}>{t.ind.rsi}</button>
                <button className="tbtn tbtn--tog" type="button" aria-pressed={!!indicators.macd} onClick={() => toggleInd("macd")}>{t.ind.macd}</button>
              </div>
              <span className="tbsep" aria-hidden="true" />
              <div className="tbgroup">
                <button className="tbtn tbtn--tog" type="button" aria-pressed={!!overlays.zones} onClick={() => setOverlays((s) => ({ ...s, zones: !s.zones }))}>{t.ind.zones}</button>
                <button className="tbtn tbtn--tog" type="button" aria-pressed={!!overlays.liquidity} onClick={() => setOverlays((s) => ({ ...s, liquidity: !s.liquidity }))}>{t.ind.liquidity}</button>
                <button className="tbtn tbtn--tog" type="button" aria-pressed={showSessions} onClick={() => setShowSessions((v) => !v)}>{t.ind.sessions}</button>
              </div>
              <span className="panel__spacer" />
              <span className="panel__hint mono">{t.chart.hint}</span>
              <button className="tbtn" type="button" title={t.chart.fullscreen} aria-label={t.chart.fullscreen} onClick={() => chartRef.current?.toggleFullscreen()}>⤢</button>
            </div>

            <div className="tread mono" aria-live="off">
              <span className="tread__t">{ohlcTime}</span>
              <span className="tread__sep" />
              <span className="tread__k">O</span><span className={`tread__v ${ohlc ? (ohlc.bull ? "up" : "down") : ""}`}>{ohlc ? fmt(ohlc.o, ohlc.dec) : "—"}</span>
              <span className="tread__k">H</span><span className={`tread__v ${ohlc ? (ohlc.bull ? "up" : "down") : ""}`}>{ohlc ? fmt(ohlc.h, ohlc.dec) : "—"}</span>
              <span className="tread__k">L</span><span className={`tread__v ${ohlc ? (ohlc.bull ? "up" : "down") : ""}`}>{ohlc ? fmt(ohlc.l, ohlc.dec) : "—"}</span>
              <span className="tread__k">C</span><span className={`tread__v ${ohlc ? (ohlc.bull ? "up" : "down") : ""}`}>{ohlc ? fmt(ohlc.c, ohlc.dec) : "—"}</span>
              <span className="tread__sep" />
              <span className="tread__k">V</span><span className="tread__v dimv">{ohlc ? Math.round(ohlc.v).toLocaleString("en-US") : "—"}</span>
              {readout && <span className="tread__hover">{t.chart.hovering}</span>}
            </div>

            <TerminalChart
              ref={chartRef}
              data={d}
              dir={rtl ? "rtl" : "ltr"}
              indicators={indicators}
              overlays={overlays}
              showSessions={showSessions}
              legendFor={legendFor}
              emptyLabel={t.chart.empty}
              onReadout={setReadout}
            />
          </section>

          {/* quote strip under the chart */}
          <section className="panel panel--quote">
            <div className="qcell"><span className="qk mono">{t.quote.bid}</span><span className="qv mono">{fmt(q?.bid ?? d?.tick?.bid)}</span></div>
            <div className="qcell"><span className="qk mono">{t.quote.ask}</span><span className="qv mono">{fmt(q?.ask ?? d?.tick?.ask)}</span></div>
            <div className="qcell"><span className="qk mono">{t.quote.spread}</span><span className="qv mono">{fmt(q?.spread ?? d?.tick?.spread, 2)}</span></div>
            <div className="qcell"><span className="qk mono">{t.quote.high}</span><span className="qv mono">{fmt(q?.high ?? d?.tick?.high ?? hi)}</span></div>
            <div className="qcell"><span className="qk mono">{t.quote.low}</span><span className="qv mono">{fmt(q?.low ?? d?.tick?.low ?? lo)}</span></div>
            <div className="qcell qcell--range">
              <span className="qk mono">{t.quote.dayRange}</span>
              <div className="dr" role="img" aria-label={t.quote.dayRange}>
                <span className="dr__fill" style={{ width: `${(rangePos * 100).toFixed(1)}%` }} />
                <span className="dr__mark" style={{ insetInlineStart: `${(rangePos * 100).toFixed(1)}%` }} />
              </div>
            </div>
          </section>

          {/* readings */}
          <section className="panel panel--readings">
            <div className="rgrid">
              <Reading k={t.readings.atr} v={fmt(d?.atr, 2)} />
              <Reading k={t.readings.bias} v={biasLabel} cls={biasDir.includes("long") || biasDir.includes("bull") ? "up" : biasDir.includes("short") || biasDir.includes("bear") ? "down" : "flatc"} />
              <Reading k={t.setup.score} v={fmt(d?.bias?.score, 2)} />
              <Reading k={t.readings.session} v={d?.session?.name ?? "—"} sub={d?.session?.note} />
              <Reading k={t.readings.ema21} v={fmt(d?.bias?.ema21, 2)} />
              <Reading k={t.readings.ema50} v={fmt(d?.bias?.ema50, 2)} />
            </div>
          </section>
        </div>

        {/* ── right rail ──────────────────────────────────── */}
        <aside className="term__side">
          <Panel title={t.panels.setup}>
            <div className="setup__head">
              <span className={`tag ${biasDir.includes("long") || biasDir.includes("bull") ? "tag--bull" : biasDir.includes("short") || biasDir.includes("bear") ? "tag--bear" : "tag--flat"}`}>
                {biasLabel}
              </span>
              <span className="mono setup__conf">{t.setup.confidence} {fmt((d?.setup?.confidence ?? 0) * (d?.setup?.confidence != null && d.setup.confidence <= 1 ? 100 : 1), 0)}%</span>
            </div>
            <Row k={t.setup.entry} v={fmt(d?.setup?.entry)} />
            <Row k={t.setup.stop} v={fmt(d?.setup?.stop_loss)} cls="down" />
            <Row k={t.setup.tp1} v={fmt(d?.setup?.tp1)} cls="up" />
            <Row k={t.setup.tp2} v={fmt(d?.setup?.tp2)} cls="up" />
            <Row k={t.setup.tp3} v={fmt(d?.setup?.tp3)} cls="up" />
            <Row k={t.setup.rr} v={`1:${fmt(d?.setup?.risk_reward, 1)}`} />
            <Row k={t.setup.session} v={d?.setup?.session ?? "—"} />
            {!!d?.setup?.factors?.length && (
              <div className="chips">
                {d.setup.factors.map((f) => (
                  <span key={f} className="chip mono">{f}</span>
                ))}
              </div>
            )}
            {d?.setup?.invalidation && (
              <p className="note mono"><b>{t.setup.invalidation}</b> {d.setup.invalidation}</p>
            )}
          </Panel>

          <Panel title={t.panels.levels}>
            <LevelRow kind="sup" label={t.levels.support} zone={sup} price={price} t={t} />
            <LevelRow kind="res" label={t.levels.resistance} zone={res} price={price} t={t} />
          </Panel>

          <PositionCalc t={t} price={price} entry={d?.setup?.entry ?? price} stop={d?.setup?.stop_loss ?? price} />

          <Panel title={t.panels.sources}>
            {feed.sources?.length ? (
              <ul className="srclist">
                {feed.sources.map((s) => (
                  <li key={s.name}>
                    <span className={`src-dot ${s.ok ? "ok" : "bad"}`} aria-hidden="true" />
                    <span className="src-name mono">{s.name}</span>
                    <span className="src-meta mono">
                      {s.ok ? t.sources.ok : t.sources.degraded}
                      {typeof s.latency_ms === "number" ? ` · ${s.latency_ms}ms` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="note mono">—</p>
            )}
          </Panel>
        </aside>
      </div>

      <footer className="term__foot mono">
        <span>{t.footer.disclaimer}</span>
        <span className="term__foot-right">
          {t.status.source.replace("{s}", d?.tick?.source ?? d?.source ?? "—")}
          <a href={`/${locale}`} className="term__back">{t.footer.backToSite} ↗</a>
        </span>
      </footer>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel">
      <div className="panel__bar">
        <span className="panel__title mono">{title}</span>
      </div>
      <div className="panel__body">{children}</div>
    </section>
  );
}

function Row({ k, v, cls }: { k: string; v: string; cls?: string }) {
  return (
    <div className="row2">
      <span className="row2__k mono">{k}</span>
      <span className={`row2__v mono ${cls ?? ""}`}>{v}</span>
    </div>
  );
}

function Reading({ k, v, sub, cls }: { k: string; v: string; sub?: string; cls?: string }) {
  return (
    <div className="reading">
      <span className="reading__k mono">{k}</span>
      <span className={`reading__v mono ${cls ?? ""}`}>{v}</span>
      {sub && <span className="reading__sub mono">{sub}</span>}
    </div>
  );
}

function LevelRow({ kind, label, zone, price, t }: { kind: "sup" | "res"; label: string; zone: Zone | null; price: number; t: TerminalDict }) {
  const mid = zone ? (zone.low + zone.high) / 2 : null;
  const dist = mid != null ? Math.abs(mid - price) : null;
  const dots = zone ? Math.max(1, Math.min(3, Math.round((zone.strength ?? 0.5) * 3))) : 0;
  return (
    <div className={`level level--${kind}`}>
      <div className="level__head">
        <span className="level__label mono">{label}</span>
        <span className="level__val mono">{mid != null ? fmt(mid, 1) : t.levels.none}</span>
      </div>
      {zone && (
        <div className="level__meta mono">
          <span className="dots" aria-hidden="true">{Array.from({ length: dots }).map((_, i) => <i key={i} />)}</span>
          <span>{zone.touches} {t.levels.touches}</span>
          <span>·</span>
          <span>{t.levels.distance} {fmt(dist, 1)}</span>
        </div>
      )}
    </div>
  );
}

function PositionCalc({ t, price, entry, stop }: { t: TerminalDict; price: number; entry: number; stop: number }) {
  const [balance, setBalance] = useState(10000);
  const [risk, setRisk] = useState(1);
  const [e, setE] = useState(entry || price);
  const [sl, setSl] = useState(stop || price);
  const riskAmt = (balance * risk) / 100;
  const perUnit = Math.abs(e - sl);
  const lots = perUnit > 0 ? riskAmt / (perUnit * 100) : 0;
  const notional = lots * 100 * e;
  const perPip = lots * 100 * 0.01;

  return (
    <Panel title={t.panels.calc}>
      <div className="calc">
        <label className="field">
          <span className="field__k mono">{t.calc.balance}</span>
          <input className="mono" type="number" inputMode="decimal" value={balance} onChange={(ev) => setBalance(+ev.target.value)} />
        </label>
        <label className="field">
          <span className="field__k mono">{t.calc.risk}</span>
          <input className="mono" type="number" inputMode="decimal" step="0.1" value={risk} onChange={(ev) => setRisk(+ev.target.value)} />
        </label>
        <label className="field">
          <span className="field__k mono">{t.calc.entry}</span>
          <input className="mono" type="number" inputMode="decimal" value={e} onChange={(ev) => setE(+ev.target.value)} />
        </label>
        <label className="field">
          <span className="field__k mono">{t.calc.stop}</span>
          <input className="mono" type="number" inputMode="decimal" value={sl} onChange={(ev) => setSl(+ev.target.value)} />
        </label>
      </div>
      <div className="calc__out">
        <Row k={t.calc.lots} v={fmt(lots, 3)} />
        <Row k={t.calc.riskAmount} v={fmt(riskAmt, 2)} />
        <Row k={t.calc.positionSize} v={fmt(notional, 0)} />
        <Row k={t.calc.perPip} v={fmt(perPip, 2)} />
      </div>
      <p className="note mono">{t.calc.note}</p>
    </Panel>
  );
}

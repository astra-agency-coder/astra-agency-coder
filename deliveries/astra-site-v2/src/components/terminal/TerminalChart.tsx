"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { ChartDeck, type ChartIndicators, type ChartOverlays } from "@/lib/chart-engine";
import type { Analysis } from "@/lib/terminal-types";

export type TerminalChartHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  resize: () => void;
  toggleFullscreen: () => void;
  setLive: (price: number, opts?: { ts?: number; barTime?: string }) => void;
};

export type ChartReadout = {
  index: number;
  t: string; o: number; h: number; l: number; c: number; v: number;
  bull: boolean; dec: number;
} | null;

/**
 * Thin React wrapper around the verified vanilla chart engine (chart.js).
 * The engine owns the canvas; React only mounts it and forwards imperative
 * commands. Re-rendering React must never re-create the engine.
 */
const TerminalChart = forwardRef<TerminalChartHandle, {
  data: Analysis | null;
  dir: "ltr" | "rtl";
  indicators: ChartIndicators;
  overlays: ChartOverlays;
  showSessions: boolean;
  legendFor: (key: string) => string;
  emptyLabel: string;
  onReadout?: (r: ChartReadout) => void;
}>(function TerminalChart(
  { data, dir, indicators, overlays, showSessions, legendFor, emptyLabel, onReadout },
  ref,
) {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<ChartDeck | null>(null);
  const legendRef = useRef(legendFor);
  legendRef.current = legendFor;
  const readoutRef = useRef(onReadout);
  readoutRef.current = onReadout;

  // Create the engine once; destroy on unmount.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const deck = new ChartDeck(canvas);
    deck.setLegend((key) => legendRef.current(key));
    deck.setReadout((r) => readoutRef.current?.(r as ChartReadout));
    chartRef.current = deck;
    return () => {
      deck.destroy();
      chartRef.current = null;
    };
  }, []);

  // Push config + data on every change.
  useEffect(() => {
    const deck = chartRef.current;
    if (!deck) return;
    deck.dir = dir;
    deck.showSessions = showSessions;
    deck.setIndicators(indicators);
    deck.setOverlays(overlays);
    if (data) deck.render(data, { dir });
    deck.resize();
  }, [data, dir, indicators, overlays, showSessions]);

  // Keep the canvas sized to its box (window resizes, panel collapses).
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => chartRef.current?.resize());
    ro.observe(holder);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(ref, () => ({
    zoomIn: () => chartRef.current?.zoomBy(0.7),
    zoomOut: () => chartRef.current?.zoomBy(1.4),
    resetZoom: () => chartRef.current?.resetZoom(),
    resize: () => chartRef.current?.resize(),
    toggleFullscreen: () => {
      const holder = holderRef.current;
      if (!holder) return;
      if (!document.fullscreenElement) void holder.requestFullscreen?.();
      else void document.exitFullscreen?.();
      window.setTimeout(() => chartRef.current?.resize(), 80);
    },
    setLive: (price, opts) => chartRef.current?.setLive(price, opts),
  }), []);

  return (
    <div className="tchart" ref={holderRef}>
      <canvas ref={canvasRef} className="tchart__canvas" role="img" aria-label="XAUUSD candlestick chart" />
      {!data && <div className="tchart__empty mono">{emptyLabel}</div>}
    </div>
  );
});

export default TerminalChart;

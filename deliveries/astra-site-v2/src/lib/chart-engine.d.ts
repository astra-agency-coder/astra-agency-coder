declare module "@/lib/chart-engine" {
  export const MIN_BARS: number;
  export const MAX_BARS: number;

  export type ChartIndicators = {
    ema?: number[];
    rsi?: number | null;
    macd?: number[] | null;
    volume?: boolean;
  };
  export type ChartOverlays = { zones?: boolean; liquidity?: boolean };

  export type LiveOpts = { ts?: number; barTime?: string; formCandle?: boolean };

  export type CandleReadout = {
    index: number;
    t: string; o: number; h: number; l: number; c: number; v: number;
    bull: boolean; dec: number;
  };

  export type ChartState = {
    candles: number;
    visible: { start: number; end: number };
    plotRect: { x: number; y: number; w: number; h: number };
    [k: string]: unknown;
  };

  export class ChartDeck {
    constructor(canvas: HTMLCanvasElement);
    dir: "ltr" | "rtl";
    showSessions: boolean;
    setLegend(fn: (key: string) => string): void;
    setReadout(fn: (r: CandleReadout | null) => void): void;
    setIndicators(cfg: ChartIndicators): void;
    setOverlays(cfg: ChartOverlays): void;
    setLive(price: number, opts?: LiveOpts): void;
    render(payload: unknown, opts?: { dir?: "ltr" | "rtl" }): void;
    resize(): void;
    destroy(): void;
    resetZoom(): void;
    panBy(amount: number): void;
    zoomBy(factor: number): void;
    getState(): ChartState;
  }
}

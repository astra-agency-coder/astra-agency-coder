/**
 * Types for the Astra Trading terminal.
 *
 * These mirror the shapes the FastAPI engine returns on :12001
 * (deliveries/astra-trading/api/app.py). The terminal is a read-only client:
 * every number it shows comes from the engine or from the captured snapshot,
 * never from the UI.
 */

export type Timeframe = "5m" | "15m" | "1h" | "4h" | "1d";

export const TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];

export type Candle = { t: string; o: number; h: number; l: number; c: number; v: number };

export type Zone = {
  kind: "support" | "resistance";
  low: number;
  high: number;
  touches: number;
  strength: number;
  last_touch?: string;
};

export type Zones = {
  atr: number;
  tolerance: number;
  supports: Zone[];
  resistances: Zone[];
};

export type Liquidity = {
  side: string;
  price: number;
  touches?: number;
  kind?: string;
  note?: string;
};

export type Bias = {
  direction: string;
  score: number;
  ema21?: number;
  ema50?: number;
  last_close?: number;
};

export type Session = { name: string; utc_hour: number; note: string };

export type Setup = {
  symbol: string;
  direction: string;
  entry_type: string;
  entry: number;
  stop_loss: number;
  tp1: number;
  tp2: number;
  tp3: number;
  risk_reward: number;
  timeframe: string;
  session: string;
  confidence: number;
  factors: string[];
  invalidation: string;
  rationale?: string;
};

export type Tick = {
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  source: string;
  ts?: string;
  high?: number;
  low?: number;
  direction?: string;
  dayDiffPercent?: number;
  marketState?: string;
  quoteAgeSeconds?: number;
};

export type Analysis = {
  symbol: string;
  timeframe: string;
  price: number;
  atr: number;
  bias: Bias;
  session: Session;
  zones: Zones;
  liquidity: Liquidity[];
  setup: Setup;
  candles: Candle[];
  indicators?: Record<string, unknown>;
  tick: Tick;
  source: string;
  generated_at?: string;
};

export type Quote = {
  symbol?: string;
  bid?: number;
  ask?: number;
  mid?: number;
  spread?: number;
  high?: number;
  low?: number;
  direction?: string;
  dayDiffPercent?: number;
  marketState?: string;
  quoteAgeSeconds?: number;
  source?: string;
  timestamp?: string;
};

export type SourceHealth = {
  name: string;
  ok: boolean;
  latency_ms?: number;
  note?: string;
  last_ok?: string;
};

import { createHash, createHmac } from 'crypto';

/**
 * AYZR trading math — shared by the API, the ledger and the Smart Risk &
 * Lot-Size Calculator. All arithmetic lives here so the mobile app, the admin
 * dashboard and the backend never disagree.
 */

/** Price move (in quote currency) that equals one pip, per symbol. */
const PIP_FACTORS: Record<string, number> = {
  XAUUSD: 0.1, // Gold: 1 pip = $0.10 → $10.50 move = 105 pips (as in the approved UI)
  XAGUSD: 0.01,
  BTCUSD: 1,
  ETHUSD: 1,
  EURUSD: 0.0001,
  GBPUSD: 0.0001,
  USDJPY: 0.01,
};

export function pipFactor(symbol: string): number {
  return PIP_FACTORS[symbol.toUpperCase()] ?? 0.0001;
}

export function pipsBetween(symbol: string, from: number, to: number): number {
  return Math.round((to - from) / pipFactor(symbol));
}

/** Pips from entry for a given price level, respecting the direction. */
export function pipsForDirection(
  symbol: string,
  direction: 'BUY' | 'SELL',
  entry: number,
  level: number,
): number {
  const raw = pipsBetween(symbol, entry, level);
  return direction === 'BUY' ? raw : -raw;
}

/** Contract size (units per 1.0 lot) per symbol. */
const CONTRACT_SIZES: Record<string, number> = {
  XAUUSD: 100, // 100 oz per lot → $1.00 move = $100 per lot
  XAGUSD: 5000,
  BTCUSD: 1,
  ETHUSD: 1,
  EURUSD: 100000,
  GBPUSD: 100000,
  USDJPY: 100000,
};

export function contractSize(symbol: string): number {
  return CONTRACT_SIZES[symbol.toUpperCase()] ?? 100000;
}

/**
 * Smart Risk & Lot-Size Calculator.
 * lots = riskAmount / (slDistanceInQuote * contractSize)
 * For XAUUSD: balance 10,000$, risk 1%, SL 12.50$ → lots = 100 / (12.5*100) = 0.08
 */
export function calculateLotSize(input: {
  symbol: string;
  balance: number;
  riskPercent: number;
  entryPrice: number;
  slPrice: number;
}): { riskAmount: number; slDistance: number; slPips: number; lotSize: number; lossAtSl: number } {
  const slDistance = Math.abs(input.entryPrice - input.slPrice);
  if (input.balance <= 0 || input.riskPercent <= 0 || slDistance <= 0) {
    return { riskAmount: 0, slDistance, slPips: 0, lotSize: 0, lossAtSl: 0 };
  }
  const riskAmount = (input.balance * input.riskPercent) / 100;
  const lossPerLot = slDistance * contractSize(input.symbol);
  const rawLots = riskAmount / lossPerLot;
  // Round down to the broker's micro-lot step (0.01), floor at 0.01 when affordable.
  const lotSize = Math.max(Math.floor(rawLots * 100) / 100, 0.01);
  return {
    riskAmount: round2(riskAmount),
    slDistance: round2(slDistance),
    slPips: Math.round(slDistance / pipFactor(input.symbol)),
    lotSize: Math.round(lotSize * 100) / 100,
    lossAtSl: round2(lotSize * lossPerLot),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Short anti-leak watermark hash for a user (e.g. AYZR-3F9A2C).
 * Embedded on VIP signal cards and PDF daily reports.
 */
export function watermarkHash(userId: string, salt: string): string {
  return createHmac('sha256', salt).update(userId).digest('hex').slice(0, 6).toUpperCase();
}

/** Terminal statuses — after these the registration ledger finalizes pips. */
export const TERMINAL_STATUSES = ['SL_HIT', 'CLOSED_MANUAL'] as const;

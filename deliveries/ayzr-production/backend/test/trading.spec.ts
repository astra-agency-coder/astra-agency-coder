import { calculateLotSize, pipsBetween, pipsForDirection, watermarkHash } from '../src/common/utils/trading.util';

describe('AYZR trading math', () => {
  it('computes gold pips exactly like the approved UI (+105 pips for 2614.50 → 2625.00)', () => {
    expect(pipsBetween('XAUUSD', 2614.5, 2625)).toBe(105);
    expect(pipsBetween('XAUUSD', 2625, 2614.5)).toBe(-105);
  });

  it('respects direction for BUY and SELL', () => {
    expect(pipsForDirection('XAUUSD', 'BUY', 2614.5, 2625)).toBe(105);
    expect(pipsForDirection('XAUUSD', 'SELL', 2638, 2628)).toBe(100);
    expect(pipsForDirection('XAUUSD', 'BUY', 2614.5, 2602)).toBe(-125);
  });

  it('falls back to a sane pip factor for unknown symbols', () => {
    expect(pipsBetween('USDBRL', 5, 5.0005)).toBe(5);
  });

  it('matches the canonical lot-size example: 10k$, 1% risk, 12.50$ SL → 0.08 lots', () => {
    const r = calculateLotSize({
      symbol: 'XAUUSD',
      balance: 10000,
      riskPercent: 1,
      entryPrice: 2614.5,
      slPrice: 2602,
    });
    expect(r.slDistance).toBe(12.5);
    expect(r.slPips).toBe(125);
    expect(r.riskAmount).toBe(100);
    expect(r.lotSize).toBe(0.08);
    expect(r.lossAtSl).toBeCloseTo(100, 2);
  });

  it('never returns zero or negative lot size', () => {
    const r = calculateLotSize({ symbol: 'XAUUSD', balance: 50, riskPercent: 0.5, entryPrice: 2600, slPrice: 2590 });
    expect(r.lotSize).toBeGreaterThan(0);
  });

  it('produces a stable 6-char uppercase watermark hash', () => {
    const h1 = watermarkHash('11111111-1111-1111-1111-111111111111', 'salt');
    const h2 = watermarkHash('11111111-1111-1111-1111-111111111111', 'salt');
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[A-F0-9]{6}$/);
  });
});

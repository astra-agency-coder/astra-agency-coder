import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.module';
import { AuthUserPayload } from '../auth/jwt.strategy';

export interface LedgerMonth {
  month: string; // YYYY-MM
  trades: number;
  wins: number;
  losses: number;
  winRate: number; // 0..100
  netPips: number;
  bestTradePips: number;
  worstTradePips: number;
  streak: number; // current consecutive-win streak
  entries: LedgerEntry[];
}

export interface LedgerEntry {
  signalId: string;
  symbol: string;
  direction: string;
  status: string;
  registeredAt: Date;
  realizedPips: number;
  lotSize: number | null;
  outcome: 'WIN' | 'LOSS' | 'SECURED' | 'PENDING';
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Personal Trader Performance Ledger ("دفتر أداء المتداول الشخصي"):
   * every "سجلت التوصية" trade is tracked; when the analyst hits TPs / BE / SL
   * the registration is finalized, and this endpoint computes the user's
   * personal monthly net pips, win rate and consistency streak.
   */
  async myLedger(auth: AuthUserPayload, month?: string): Promise<LedgerMonth> {
    const now = new Date();
    const target = month && /^\d{4}-\d{2}$/.test(month) ? month : monthOf(now);
    const [year, mon] = target.split('-').map(Number);
    const start = new Date(Date.UTC(year, mon - 1, 1));
    const end = new Date(Date.UTC(mon === 12 ? year + 1 : year, mon === 12 ? 0 : mon, 1));

    const registrations = await this.prisma.signalRegistration.findMany({
      where: { userId: auth.id, createdAt: { gte: start, lt: end } },
      orderBy: { createdAt: 'desc' },
      include: {
        signal: {
          select: {
            id: true,
            symbol: true,
            direction: true,
            status: true,
            pipsResult: true,
          },
        },
      },
    });

    const entries: LedgerEntry[] = registrations.map((r) => ({
      signalId: r.signal.id,
      symbol: r.signal.symbol,
      direction: r.signal.direction,
      status: r.signal.status,
      registeredAt: r.createdAt,
      realizedPips: r.realizedPips,
      lotSize: r.customLotSize === null ? null : Number(r.customLotSize),
      outcome: outcomeOf(r.realizedPips, r.signal.status),
    }));

    const closed = entries.filter((e) => e.outcome !== 'PENDING');
    const wins = closed.filter((e) => e.outcome === 'WIN').length;
    const losses = closed.filter((e) => e.outcome === 'LOSS').length;
    const netPips = closed.reduce((sum, e) => sum + e.realizedPips, 0);

    // Current consecutive-win streak over the month's closed trades (newest first).
    let streak = 0;
    for (const entry of closed) {
      if (entry.outcome === 'WIN') streak += 1;
      else break;
    }

    return {
      month: target,
      trades: entries.length,
      wins,
      losses,
      winRate: closed.length > 0 ? Math.round((wins / closed.length) * 1000) / 10 : 0,
      netPips,
      bestTradePips: closed.length > 0 ? Math.max(...closed.map((e) => e.realizedPips)) : 0,
      worstTradePips: closed.length > 0 ? Math.min(...closed.map((e) => e.realizedPips)) : 0,
      streak,
      entries,
    };
  }

  /** Global lifetime totals for the account screen header. */
  async lifetimeTotals(auth: AuthUserPayload) {
    const registrations = await this.prisma.signalRegistration.findMany({
      where: { userId: auth.id },
      select: { realizedPips: true, signal: { select: { status: true } } },
    });
    const closed = registrations.filter(
      (r) => r.signal.status !== 'ACTIVE' && r.realizedPips !== 0,
    );
    const wins = closed.filter((r) => r.realizedPips > 0).length;
    return {
      totalTrades: registrations.length,
      closedTrades: closed.length,
      wins,
      winRate: closed.length > 0 ? Math.round((wins / closed.length) * 1000) / 10 : 0,
      netPips: closed.reduce((s, r) => s + r.realizedPips, 0),
    };
  }
}

function monthOf(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function outcomeOf(realizedPips: number, status: string): LedgerEntry['outcome'] {
  if (status === 'ACTIVE') return 'PENDING';
  if (realizedPips > 0) return 'WIN';
  if (realizedPips < 0) return 'LOSS';
  return 'SECURED'; // break-even exit
}

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SubscriptionTier, SignalStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.module';
import { EventsGateway } from '../websocket/events.gateway';
import { FcmService } from '../common/fcm/fcm.service';
import { watermarkHash, pipsForDirection } from '../common/utils/trading.util';
import { CreateSignalDto, TriggerEventDto, UpdateSignalDto } from './dto/signals.dto';
import { AuthUserPayload } from '../auth/jwt.strategy';

const TIER_RANK: Record<SubscriptionTier, number> = {
  FREE: 0,
  PRO: 1,
  VIP_GOLD: 2,
};

const STAFF_ROLES = ['SUPER_ADMIN', 'ANALYST', 'SUPPORT_AGENT'];

/** Bilingual timeline templates for the one-click analyst macro triggers. */
const TRIGGER_TEMPLATES: Record<
  string,
  { ar: (pips: number) => string; en: (pips: number) => string; fcmKey: 'tp' | 'be' | 'sl' }
> = {
  TP1_HIT: {
    ar: (p) => `🎯 تحقق الهدف الأول! (+${p} نقاط)`,
    en: (p) => `🎯 Target 1 reached! (+${p} pips)`,
    fcmKey: 'tp',
  },
  TP2_HIT: {
    ar: (p) => `🎯 تحقق الهدف الثاني! (${p >= 0 ? '+' : ''}${p} نقاط)`,
    en: (p) => `🎯 Target 2 reached! (${p >= 0 ? '+' : ''}${p} pips)`,
    fcmKey: 'tp',
  },
  TP3_HIT: {
    ar: (p) => `🏆 تحقق الهدف الثالث! (${p >= 0 ? '+' : ''}${p} نقاط)`,
    en: (p) => `🏆 Target 3 reached! (${p >= 0 ? '+' : ''}${p} pips)`,
    fcmKey: 'tp',
  },
  BREAK_EVEN_SECURED: {
    ar: () => '🔒 تم تأمين الصفقة عند نقطة الدخول (Break-Even Secured)',
    en: () => '🔒 Trade secured at entry (Break-Even Secured)',
    fcmKey: 'be',
  },
  BE_HIT: {
    ar: () => '🛡️ تم ضرب تأمين الدخول (خروج آمن بدون خسارة)',
    en: () => '🛡️ Break-even stop hit (safe exit, no loss)',
    fcmKey: 'be',
  },
  SL_HIT: {
    ar: (p) => `🛑 تم ضرب وقف الخسارة (${p} نقاط) — التزم بإدارة رأس المال`,
    en: (p) => `🛑 Stop-loss hit (${p} pips) — stick to your risk plan`,
    fcmKey: 'sl',
  },
  CLOSED_MANUAL: {
    ar: (p) => `✅ تم إغلاق الصفقة يدويًا (${p >= 0 ? '+' : ''}${p} نقاط)`,
    en: (p) => `✅ Trade closed manually (${p >= 0 ? '+' : ''}${p} pips)`,
    fcmKey: 'tp',
  },
};

export interface SignalSummaryDto {
  id: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  status: SignalStatus;
  entryPrice: number;
  tp1Price: number;
  tp2Price: number | null;
  tp3Price: number | null;
  slPrice: number;
  breakEvenPrice: number | null;
  pipsResult: number;
  minTier: SubscriptionTier;
  analystNoteAr: string | null;
  analystNoteEn: string | null;
  publishedAt: Date;
  likes: number;
  registrations: number;
  likedByMe: boolean;
  registeredByMe: boolean;
  watermark: string;
}

@Injectable()
export class SignalsService {
  private readonly logger = new Logger(SignalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: EventsGateway,
    private readonly fcm: FcmService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Historical visibility rule: FREE users see today's signals only, PRO sees
   * the last 7 days, VIP_GOLD (and staff) see the full history. Locked past
   * signals are excluded from the feed with a lock banner on the client side.
   */
  async listSignals(auth: AuthUserPayload, scope?: 'today' | 'week' | 'all') {
    const isStaff = STAFF_ROLES.includes(auth.role);
    const tierRank = TIER_RANK[auth.tier];
    const effectiveScope = scope ?? (auth.tier === 'VIP_GOLD' || isStaff ? 'all' : 'today');

    const now = new Date();
    let publishedAfter: Date | null = null;
    if (!isStaff) {
      if (effectiveScope === 'today' || (effectiveScope !== 'all' && auth.tier === 'FREE')) {
        const start = new Date(now);
        start.setUTCHours(0, 0, 0, 0);
        publishedAfter = start;
      } else if (effectiveScope === 'week' || auth.tier === 'PRO') {
        publishedAfter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      }
    }

    const signals = await this.prisma.signal.findMany({
      where: {
        ...(publishedAfter ? { publishedAt: { gte: publishedAfter } } : {}),
        // Tier gate: a signal is visible when the user's tier reaches its min_tier.
        ...(isStaff
          ? {}
          : { minTier: { in: (Object.keys(TIER_RANK) as SubscriptionTier[]).filter((t) => TIER_RANK[t] <= tierRank) } }),
      },
      orderBy: { publishedAt: 'desc' },
      include: {
        likes: { where: { userId: auth.id }, select: { userId: true } },
        registrations: { where: { userId: auth.id }, select: { userId: true } },
        _count: { select: { likes: true, registrations: true } },
      },
      take: 100,
    });

    const watermark = watermarkHash(auth.id, this.config.get<string>('watermarkSalt') ?? '');
    return {
      scope: effectiveScope,
      watermark,
      signals: signals.map((s) => this.mapSummary(s, auth.id, watermark)),
    };
  }

  async getSignal(auth: AuthUserPayload, signalId: string) {
    const signal = await this.prisma.signal.findUnique({
      where: { id: signalId },
      include: {
        updates: { orderBy: { createdAt: 'asc' }, include: { analyst: { select: { fullName: true } } } },
        analyst: { select: { id: true, fullName: true } },
        likes: { where: { userId: auth.id }, select: { userId: true } },
        registrations: { where: { userId: auth.id }, select: { userId: true, customLotSize: true, realizedPips: true } },
        _count: { select: { likes: true, registrations: true } },
      },
    });
    if (!signal) throw new NotFoundException('SIGNAL_NOT_FOUND');

    const isStaff = STAFF_ROLES.includes(auth.role);
    if (!isStaff && TIER_RANK[auth.tier] < TIER_RANK[signal.minTier]) {
      throw new ForbiddenException('TIER_REQUIRED');
    }
    const watermark = watermarkHash(auth.id, this.config.get<string>('watermarkSalt') ?? '');
    return {
      ...this.mapSummary(signal, auth.id, watermark),
      analyst: signal.analyst,
      timeline: signal.updates.map((u) => ({
        id: u.id,
        eventType: u.eventType,
        messageAr: u.messageAr,
        messageEn: u.messageEn,
        createdAt: u.createdAt,
        analystName: u.analyst.fullName,
      })),
      myRegistration: signal.registrations[0]
        ? {
            lotSize: signal.registrations[0].customLotSize,
            realizedPips: signal.registrations[0].realizedPips,
          }
        : null,
    };
  }

  async createSignal(auth: AuthUserPayload, dto: CreateSignalDto) {
    this.validatePrices(dto.direction, dto.entryPrice, dto.tp1Price, dto.slPrice);
    const signal = await this.prisma.signal.create({
      data: {
        analystId: auth.id,
        symbol: dto.symbol,
        direction: dto.direction,
        entryPrice: dto.entryPrice,
        tp1Price: dto.tp1Price,
        tp2Price: dto.tp2Price ?? null,
        tp3Price: dto.tp3Price ?? null,
        slPrice: dto.slPrice,
        breakEvenPrice: dto.breakEvenPrice ?? null,
        minTier: dto.minTier ?? 'VIP_GOLD',
        analystNoteAr: dto.analystNoteAr ?? null,
        analystNoteEn: dto.analystNoteEn ?? null,
      },
    });
    await this.notifyNewSignal(signal);
    return { signal: this.mapPlain(signal) };
  }

  async updateSignal(signalId: string, dto: UpdateSignalDto) {
    const existing = await this.prisma.signal.findUnique({ where: { id: signalId } });
    if (!existing) throw new NotFoundException('SIGNAL_NOT_FOUND');
    const direction = dto.direction ?? existing.direction;
    const entry = dto.entryPrice ?? Number(existing.entryPrice);
    const tp1 = dto.tp1Price ?? Number(existing.tp1Price);
    const sl = dto.slPrice ?? Number(existing.slPrice);
    this.validatePrices(direction, entry, tp1, sl);
    const signal = await this.prisma.signal.update({
      where: { id: signalId },
      data: {
        ...(dto.symbol !== undefined ? { symbol: dto.symbol } : {}),
        ...(dto.direction !== undefined ? { direction: dto.direction } : {}),
        ...(dto.entryPrice !== undefined ? { entryPrice: dto.entryPrice } : {}),
        ...(dto.tp1Price !== undefined ? { tp1Price: dto.tp1Price } : {}),
        ...(dto.tp2Price !== undefined ? { tp2Price: dto.tp2Price } : {}),
        ...(dto.tp3Price !== undefined ? { tp3Price: dto.tp3Price } : {}),
        ...(dto.slPrice !== undefined ? { slPrice: dto.slPrice } : {}),
        ...(dto.breakEvenPrice !== undefined ? { breakEvenPrice: dto.breakEvenPrice } : {}),
        ...(dto.minTier !== undefined ? { minTier: dto.minTier } : {}),
        ...(dto.analystNoteAr !== undefined ? { analystNoteAr: dto.analystNoteAr } : {}),
        ...(dto.analystNoteEn !== undefined ? { analystNoteEn: dto.analystNoteEn } : {}),
      },
    });
    return { signal: this.mapPlain(signal) };
  }

  async deleteSignal(signalId: string) {
    const existing = await this.prisma.signal.findUnique({ where: { id: signalId } });
    if (!existing) throw new NotFoundException('SIGNAL_NOT_FOUND');
    await this.prisma.signal.delete({ where: { id: signalId } });
    return { ok: true };
  }

  /** "أحببته" — heart toggle with live counter broadcast. */
  async toggleLike(auth: AuthUserPayload, signalId: string) {
    await this.ensureSignalExists(signalId);
    const existing = await this.prisma.signalLike.findUnique({
      where: { signalId_userId: { signalId, userId: auth.id } },
    });
    if (existing) {
      await this.prisma.signalLike.delete({
        where: { signalId_userId: { signalId, userId: auth.id } },
      });
    } else {
      await this.prisma.signalLike.create({
        data: { signalId, userId: auth.id },
      });
    }
    const counters = await this.publicCounters(signalId);
    this.gateway.emitSignalCounters({ signalId, ...counters });
    return { liked: !existing, ...counters };
  }

  /**
   * "سجلت التوصية" — records that the user personally took the trade and logs
   * it into their Personal Trader Performance Ledger.
   */
  async registerTrade(auth: AuthUserPayload, signalId: string, lotSize?: number) {
    const signal = await this.ensureSignalExists(signalId);
    const registration = await this.prisma.signalRegistration.upsert({
      where: { signalId_userId: { signalId, userId: auth.id } },
      update: {
        ...(lotSize !== undefined ? { customLotSize: lotSize } : {}),
        // Late registration on an advanced/closed signal carries its progress pips.
        realizedPips: signal.pipsResult,
      },
      create: {
        signalId,
        userId: auth.id,
        customLotSize: lotSize ?? null,
        realizedPips: signal.pipsResult,
      },
    });
    const counters = await this.publicCounters(signalId);
    this.gateway.emitSignalCounters({ signalId, ...counters });
    return { registered: true, registration, ...counters };
  }

  /**
   * One-Click Analyst Macro Trigger: in a single sub-second round-trip it
   * updates the signal status, appends the formatted timeline entry, live-
   * broadcasts to every connected client and dispatches bilingual FCM pushes
   * with risk-management guidance.
   */
  async triggerEvent(auth: AuthUserPayload, signalId: string, dto: TriggerEventDto) {
    const signal = await this.prisma.signal.findUnique({ where: { id: signalId } });
    if (!signal) throw new NotFoundException('SIGNAL_NOT_FOUND');
    if (signal.status === dto.eventType) {
      throw new BadRequestException('EVENT_ALREADY_APPLIED');
    }

    const { status, pips } = this.resolveEventOutcome(signal, dto.eventType, dto.manualPips);
    const template = TRIGGER_TEMPLATES[dto.eventType];

    const [updated, update] = await this.prisma.$transaction([
      this.prisma.signal.update({
        where: { id: signalId },
        data: { status, ...(dto.eventType !== 'BREAK_EVEN_SECURED' ? { pipsResult: pips } : {}) },
      }),
      this.prisma.signalUpdate.create({
        data: {
          signalId,
          analystId: auth.id,
          eventType: dto.eventType,
          messageAr: template.ar(pips),
          messageEn: template.en(pips),
        },
      }),
    ]);

    const timelinePayload = {
      signalId,
      status,
      pipsResult: updated.pipsResult,
      update: {
        id: update.id,
        eventType: update.eventType,
        messageAr: update.messageAr,
        messageEn: update.messageEn,
        createdAt: update.createdAt.toISOString(),
      },
    };
    this.gateway.emitSignalTimeline(timelinePayload);
    this.gateway.emitSignalStatus({
      signalId,
      status,
      pipsResult: updated.pipsResult,
    });

    await this.pushTriggerNotifications(updated, update, template.fcmKey);
    return { signal: this.mapPlain(updated), update };
  }

  async publicCounters(signalId: string): Promise<{ likes: number; registrations: number }> {
    const [likes, registrations, offsets] = await Promise.all([
      this.prisma.signalLike.count({ where: { signalId } }),
      this.prisma.signalRegistration.count({ where: { signalId } }),
      this.prisma.signal.findUniqueOrThrow({
        where: { id: signalId },
        select: { likesBoostOffset: true, registrationsBoostOffset: true },
      }),
    ]);
    return {
      likes: likes + offsets.likesBoostOffset,
      registrations: registrations + offsets.registrationsBoostOffset,
    };
  }

  // ---------- private helpers ----------

  private validatePrices(direction: 'BUY' | 'SELL', entry: number, tp1: number, sl: number): void {
    if (direction === 'BUY') {
      if (tp1 <= entry || sl >= entry) {
        throw new BadRequestException('INVALID_PRICE_STRUCTURE_BUY');
      }
    } else {
      if (tp1 >= entry || sl <= entry) {
        throw new BadRequestException('INVALID_PRICE_STRUCTURE_SELL');
      }
    }
  }

  private async ensureSignalExists(signalId: string) {
    const signal = await this.prisma.signal.findUnique({ where: { id: signalId } });
    if (!signal) throw new NotFoundException('SIGNAL_NOT_FOUND');
    return signal;
  }

  private resolveEventOutcome(
    signal: { symbol: string; direction: 'BUY' | 'SELL'; entryPrice: unknown; tp1Price: unknown; tp2Price: unknown; tp3Price: unknown; slPrice: unknown; breakEvenPrice: unknown },
    eventType: string,
    manualPips?: number,
  ): { status: SignalStatus; pips: number } {
    const entry = Number(signal.entryPrice);
    const levelFor = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

    switch (eventType) {
      case 'TP1_HIT':
        return { status: 'TP1_HIT', pips: pipsForDirection(signal.symbol, signal.direction, entry, Number(signal.tp1Price)) };
      case 'TP2_HIT': {
        const tp2 = levelFor(signal.tp2Price);
        if (tp2 === null) throw new BadRequestException('TP2_NOT_SET');
        return { status: 'TP2_HIT', pips: pipsForDirection(signal.symbol, signal.direction, entry, tp2) };
      }
      case 'TP3_HIT': {
        const tp3 = levelFor(signal.tp3Price);
        if (tp3 === null) throw new BadRequestException('TP3_NOT_SET');
        return { status: 'TP3_HIT', pips: pipsForDirection(signal.symbol, signal.direction, entry, tp3) };
      }
      case 'BREAK_EVEN_SECURED': {
        const be = levelFor(signal.breakEvenPrice) ?? entry;
        return { status: 'BREAK_EVEN_SECURED', pips: pipsForDirection(signal.symbol, signal.direction, entry, be) };
      }
      case 'BE_HIT':
        return { status: 'BE_HIT', pips: 0 };
      case 'SL_HIT':
        return { status: 'SL_HIT', pips: pipsForDirection(signal.symbol, signal.direction, entry, Number(signal.slPrice)) };
      case 'CLOSED_MANUAL':
        return { status: 'CLOSED_MANUAL', pips: manualPips ?? 0 };
      default:
        throw new BadRequestException('UNKNOWN_EVENT_TYPE');
    }
  }

  /** Realtime + FCM fan-out for a trigger — targets users who took the trade. */
  private async pushTriggerNotifications(
    signal: { id: string; symbol: string; direction: 'BUY' | 'SELL'; status: SignalStatus; pipsResult: number },
    update: { messageAr: string; messageEn: string; eventType: string },
    fcmKey: 'tp' | 'be' | 'sl',
  ): Promise<void> {
    const registered = await this.prisma.signalRegistration.findMany({
      where: { signalId: signal.id },
      select: { userId: true },
    });

    const fcmFilter: Record<string, 'notifyTpHits' | 'notifyBreakEven'> = {
      TP1_HIT: 'notifyTpHits',
      TP2_HIT: 'notifyTpHits',
      TP3_HIT: 'notifyTpHits',
      BREAK_EVEN_SECURED: 'notifyBreakEven',
      BE_HIT: 'notifyBreakEven',
      SL_HIT: 'notifyBreakEven',
      CLOSED_MANUAL: 'notifyTpHits',
    };

    const guidanceAr =
      fcmKey === 'tp'
        ? 'فكّر بتأمين جزء من الأرباح وتفعيل وقف الخسارة المتحرك.'
        : fcmKey === 'be'
          ? 'الصفقة مؤمنة الآن — لا خسارة محتملة. اترك الباقي يتحرك بحرية.'
          : 'التزم بحجم المخاطرة المحدد ولا تضاعف الصفقة الخاسرة.';
    const guidanceEn =
      fcmKey === 'tp'
        ? 'Consider securing part of the profit and enabling a trailing stop.'
        : fcmKey === 'be'
          ? 'The trade is now secured — no possible loss. Let the rest run freely.'
          : 'Stick to your defined risk size and never average down a losing trade.';

    const users = await this.prisma.user.findMany({
      where: { id: { in: registered.map((r) => r.userId) }, isBanned: false, fcmToken: { not: null } },
      select: {
        fcmToken: true,
        preferredLang: true,
        notificationPreference: {
          select: {
            notifyNewSignals: true,
            notifyTpHits: true,
            notifyBreakEven: true,
            notifyDailyReports: true,
            notifyAnalystBroadcasts: true,
          },
        },
      },
    });

    const recipients = users
      .filter((u) => {
        const pref = u.notificationPreference;
        if (!pref) return true;
        return fcmKey === 'sl'
          ? pref.notifyBreakEven && pref.notifyTpHits
          : pref[fcmFilter[update.eventType]];
      })
      .map((u) => ({ token: u.fcmToken as string, lang: u.preferredLang }));

    await this.fcm.sendToRecipients(recipients, {
      titleAr: `AYZR — ${signal.symbol}`,
      titleEn: `AYZR — ${signal.symbol}`,
      bodyAr: `${update.messageAr}\n${guidanceAr}`,
      bodyEn: `${update.messageEn}\n${guidanceEn}`,
      data: {
        type: 'signal_trigger',
        signalId: signal.id,
        eventType: update.eventType,
        pips: String(signal.pipsResult),
      },
    });
  }

  private async notifyNewSignal(
    signal: { id: string; symbol: string; direction: 'BUY' | 'SELL'; minTier: SubscriptionTier },
  ): Promise<void> {
    const tierRank = TIER_RANK[signal.minTier];
    const eligibleTiers = (Object.keys(TIER_RANK) as SubscriptionTier[]).filter(
      (t) => TIER_RANK[t] >= tierRank,
    );
    const users = await this.prisma.user.findMany({
      where: { isBanned: false, tier: { in: eligibleTiers }, fcmToken: { not: null } },
      select: {
        fcmToken: true,
        preferredLang: true,
        notificationPreference: {
          select: {
            notifyNewSignals: true,
            notifyTpHits: true,
            notifyBreakEven: true,
            notifyDailyReports: true,
            notifyAnalystBroadcasts: true,
          },
        },
      },
    });
    const recipients = users
      .filter((u) => u.notificationPreference?.notifyNewSignals ?? true)
      .map((u) => ({ token: u.fcmToken as string, lang: u.preferredLang }));

    await this.fcm.sendToRecipients(recipients, {
      titleAr: '⚡ توصية شراء جديدة',
      titleEn: '⚡ New Signal Published',
      bodyAr: `توصية جديدة على ${signal.symbol} — راجعها الآن قبل الحركة القادمة.`,
      bodyEn: `A new ${signal.symbol} signal is live — review it before the next move.`,
      data: { type: 'new_signal', signalId: signal.id },
    });
  }

  private mapSummary(
    signal: {
      id: string;
      symbol: string;
      direction: 'BUY' | 'SELL';
      status: SignalStatus;
      entryPrice: unknown;
      tp1Price: unknown;
      tp2Price: unknown;
      tp3Price: unknown;
      slPrice: unknown;
      breakEvenPrice: unknown;
      pipsResult: number;
      minTier: SubscriptionTier;
      likesBoostOffset: number;
      registrationsBoostOffset: number;
      analystNoteAr: string | null;
      analystNoteEn: string | null;
      publishedAt: Date;
      likes: { userId: string }[];
      registrations: { userId: string }[];
      _count: { likes: number; registrations: number };
    },
    userId: string,
    watermark: string,
  ): SignalSummaryDto {
    return {
      id: signal.id,
      symbol: signal.symbol,
      direction: signal.direction,
      status: signal.status,
      entryPrice: Number(signal.entryPrice),
      tp1Price: Number(signal.tp1Price),
      tp2Price: signal.tp2Price === null ? null : Number(signal.tp2Price),
      tp3Price: signal.tp3Price === null ? null : Number(signal.tp3Price),
      slPrice: Number(signal.slPrice),
      breakEvenPrice: signal.breakEvenPrice === null ? null : Number(signal.breakEvenPrice),
      pipsResult: signal.pipsResult,
      minTier: signal.minTier,
      analystNoteAr: signal.analystNoteAr,
      analystNoteEn: signal.analystNoteEn,
      publishedAt: signal.publishedAt,
      // Public counters = real interactions + admin Smart-Drip boost offsets.
      likes: signal._count.likes + signal.likesBoostOffset,
      registrations: signal._count.registrations + signal.registrationsBoostOffset,
      likedByMe: signal.likes.some((l) => l.userId === userId),
      registeredByMe: signal.registrations.some((r) => r.userId === userId),
      watermark,
    };
  }

  private mapPlain(signal: {
    id: string;
    symbol: string;
    direction: 'BUY' | 'SELL';
    status: SignalStatus;
    entryPrice: unknown;
    tp1Price: unknown;
    tp2Price: unknown;
    tp3Price: unknown;
    slPrice: unknown;
    breakEvenPrice: unknown;
    pipsResult: number;
    minTier: SubscriptionTier;
    analystNoteAr: string | null;
    analystNoteEn: string | null;
    publishedAt: Date;
  }) {
    return {
      id: signal.id,
      symbol: signal.symbol,
      direction: signal.direction,
      status: signal.status,
      entryPrice: Number(signal.entryPrice),
      tp1Price: Number(signal.tp1Price),
      tp2Price: signal.tp2Price === null ? null : Number(signal.tp2Price),
      tp3Price: signal.tp3Price === null ? null : Number(signal.tp3Price),
      slPrice: Number(signal.slPrice),
      breakEvenPrice: signal.breakEvenPrice === null ? null : Number(signal.breakEvenPrice),
      pipsResult: signal.pipsResult,
      minTier: signal.minTier,
      analystNoteAr: signal.analystNoteAr,
      analystNoteEn: signal.analystNoteEn,
      publishedAt: signal.publishedAt,
    };
  }
}

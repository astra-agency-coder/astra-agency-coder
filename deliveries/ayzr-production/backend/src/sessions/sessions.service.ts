import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.module';

export interface ActiveSession {
  key: 'london_ny_overlap' | 'london' | 'new_york' | 'asian' | 'sydney' | 'closed';
  nameAr: string;
  nameEn: string;
  peakLiquidity: boolean;
}

export interface SessionPulse {
  session: ActiveSession;
  nextEvents: {
    id: string;
    titleAr: string;
    titleEn: string;
    currency: string;
    impact: string;
    eventTime: Date;
    secondsRemaining: number;
  }[];
}

/** Session windows in UTC hours (gold-focused liquidity model). */
const SESSIONS = {
  SYDNEY: { start: 22, end: 7, key: 'sydney', ar: 'جلسة سيدني', en: 'Sydney Session', peak: false },
  ASIAN: { start: 0, end: 9, key: 'asian', ar: 'الجلسة الآسيوية', en: 'Asian Session', peak: false },
  LONDON: { start: 7, end: 16, key: 'london', ar: 'جلسة لندن', en: 'London Session', peak: false },
  NEW_YORK: { start: 12, end: 21, key: 'new_york', ar: 'جلسة نيويورك', en: 'New York Session', peak: false },
} as const;

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Gold Market Session & High-Impact News Pulse:
   * the active liquidity session plus a countdown list for the next major
   * USD releases (CPI / NFP / FOMC).
   */
  async pulse(): Promise<SessionPulse> {
    const session = this.activeSession(new Date());
    const now = Date.now();
    const events = await this.prisma.economicEvent.findMany({
      where: { eventTime: { gte: new Date(now) } },
      orderBy: { eventTime: 'asc' },
      take: 5,
    });
    return {
      session,
      nextEvents: events.map((e) => ({
        id: e.id,
        titleAr: e.titleAr,
        titleEn: e.titleEn,
        currency: e.currency,
        impact: e.impact,
        eventTime: e.eventTime,
        secondsRemaining: Math.max(0, Math.floor((e.eventTime.getTime() - now) / 1000)),
      })),
    };
  }

  activeSession(now: Date): ActiveSession {
    const day = now.getUTCDay(); // 0 = Sun, 6 = Sat
    const hours = now.getUTCHours() + now.getUTCMinutes() / 60;

    // Forex market closed from Friday 21:00 UTC to Sunday 22:00 UTC.
    if ((day === 5 && hours >= 21) || day === 6 || (day === 0 && hours < 22)) {
      return { key: 'closed', nameAr: 'السوق مغلق — عطلة نهاية الأسبوع', nameEn: 'Market Closed — Weekend', peakLiquidity: false };
    }

    const inWindow = (s: { start: number; end: number }): boolean =>
      s.start <= s.end ? hours >= s.start && hours < s.end : hours >= s.start || hours < s.end;

    // London ∩ NY overlap = peak gold liquidity (12:00–16:00 UTC).
    if (inWindow({ start: 12, end: 16 })) {
      return {
        key: 'london_ny_overlap',
        nameAr: 'تداخل نيويورك — ذروة سيولة الذهب',
        nameEn: 'NY Overlap — Peak Gold Liquidity',
        peakLiquidity: true,
      };
    }
    if (inWindow(SESSIONS.LONDON)) {
      return { key: 'london', nameAr: SESSIONS.LONDON.ar, nameEn: SESSIONS.LONDON.en, peakLiquidity: false };
    }
    if (inWindow(SESSIONS.NEW_YORK)) {
      return { key: 'new_york', nameAr: SESSIONS.NEW_YORK.ar, nameEn: SESSIONS.NEW_YORK.en, peakLiquidity: false };
    }
    if (inWindow(SESSIONS.ASIAN)) {
      return { key: 'asian', nameAr: SESSIONS.ASIAN.ar, nameEn: SESSIONS.ASIAN.en, peakLiquidity: false };
    }
    return { key: 'sydney', nameAr: SESSIONS.SYDNEY.ar, nameEn: SESSIONS.SYDNEY.en, peakLiquidity: false };
  }
}

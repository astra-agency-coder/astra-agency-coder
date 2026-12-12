import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.module';
import { EventsGateway } from '../websocket/events.gateway';
import { FcmService } from '../common/fcm/fcm.service';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { CreateBroadcastDto } from './dto/broadcasts.dto';

export interface BroadcastSummary {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  category: string;
  analystName: string;
  createdAt: Date;
  fires: number;
  likes: number;
  myReaction: 'fire' | 'like' | null;
}

@Injectable()
export class BroadcastsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: EventsGateway,
    private readonly fcm: FcmService,
  ) {}

  async listBroadcasts(auth: AuthUserPayload, take = 50): Promise<{ broadcasts: BroadcastSummary[] }> {
    const broadcasts = await this.prisma.analystBroadcast.findMany({
      orderBy: { createdAt: 'desc' },
      take,
      include: { analyst: { select: { fullName: true } } },
    });

    const reactionRows = await this.prisma.broadcastReaction.findMany({
      where: { userId: auth.id, broadcastId: { in: broadcasts.map((b) => b.id) } },
      select: { broadcastId: true, reaction: true },
    });
    const myByBroadcast = new Map(reactionRows.map((r) => [r.broadcastId, r.reaction]));

    const counts = await this.prisma.broadcastReaction.groupBy({
      by: ['broadcastId', 'reaction'],
      where: { broadcastId: { in: broadcasts.map((b) => b.id) } },
      _count: { _all: true },
    });
    const countMap = new Map<string, { fire: number; like: number }>();
    for (const row of counts) {
      const entry = countMap.get(row.broadcastId) ?? { fire: 0, like: 0 };
      if (row.reaction === 'fire') entry.fire += row._count._all;
      else entry.like += row._count._all;
      countMap.set(row.broadcastId, entry);
    }

    return {
      broadcasts: broadcasts.map((b) => ({
        id: b.id,
        titleAr: b.titleAr,
        titleEn: b.titleEn,
        bodyAr: b.bodyAr,
        bodyEn: b.bodyEn,
        category: b.category,
        analystName: b.analyst.fullName,
        createdAt: b.createdAt,
        fires: (countMap.get(b.id)?.fire ?? 0) + b.fireBoostOffset,
        likes: (countMap.get(b.id)?.like ?? 0) + b.likeBoostOffset,
        myReaction: (myByBroadcast.get(b.id) as 'fire' | 'like' | undefined) ?? null,
      })),
    };
  }

  async createBroadcast(auth: AuthUserPayload, dto: CreateBroadcastDto) {
    const broadcast = await this.prisma.analystBroadcast.create({
      data: {
        analystId: auth.id,
        titleAr: dto.titleAr,
        titleEn: dto.titleEn,
        bodyAr: dto.bodyAr,
        bodyEn: dto.bodyEn,
        category: dto.category ?? 'announcement',
      },
      include: { analyst: { select: { fullName: true } } },
    });

    const summary: BroadcastSummary = {
      id: broadcast.id,
      titleAr: broadcast.titleAr,
      titleEn: broadcast.titleEn,
      bodyAr: broadcast.bodyAr,
      bodyEn: broadcast.bodyEn,
      category: broadcast.category,
      analystName: broadcast.analyst.fullName,
      createdAt: broadcast.createdAt,
      fires: 0,
      likes: 0,
      myReaction: null,
    };
    this.gateway.emitNewBroadcast(summary);

    const users = await this.prisma.user.findMany({
      where: { isBanned: false, fcmToken: { not: null } },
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
      .filter((u) => u.notificationPreference?.notifyAnalystBroadcasts ?? true)
      .map((u) => ({ token: u.fcmToken as string, lang: u.preferredLang }));
    await this.fcm.sendToRecipients(recipients, {
      titleAr: `📣 ${broadcast.titleAr}`,
      titleEn: `📣 ${broadcast.titleEn}`,
      bodyAr: broadcast.bodyAr,
      bodyEn: broadcast.bodyEn,
      data: { type: 'broadcast', broadcastId: broadcast.id },
    });
    return { broadcast: summary };
  }

  /** 🔥 / 👍 emoji reactions with live counter broadcast. */
  async react(auth: AuthUserPayload, broadcastId: string, reaction: 'fire' | 'like') {
    const broadcast = await this.prisma.analystBroadcast.findUnique({
      where: { id: broadcastId },
    });
    if (!broadcast) throw new NotFoundException('BROADCAST_NOT_FOUND');

    const existing = await this.prisma.broadcastReaction.findUnique({
      where: { broadcastId_userId: { broadcastId, userId: auth.id } },
    });

    if (existing && existing.reaction === reaction) {
      await this.prisma.broadcastReaction.delete({
        where: { broadcastId_userId: { broadcastId, userId: auth.id } },
      });
    } else if (existing) {
      await this.prisma.broadcastReaction.update({
        where: { broadcastId_userId: { broadcastId, userId: auth.id } },
        data: { reaction },
      });
    } else {
      await this.prisma.broadcastReaction.create({
        data: { broadcastId, userId: auth.id, reaction },
      });
    }

    const counts = await this.prisma.broadcastReaction.groupBy({
      by: ['reaction'],
      where: { broadcastId },
      _count: { _all: true },
    });
    const fires = counts.find((c) => c.reaction === 'fire')?._count._all ?? 0;
    const likes = counts.find((c) => c.reaction === 'like')?._count._all ?? 0;
    return {
      broadcastId,
      fires: fires + broadcast.fireBoostOffset,
      likes: likes + broadcast.likeBoostOffset,
      myReaction: existing && existing.reaction === reaction ? null : reaction,
    };
  }
}

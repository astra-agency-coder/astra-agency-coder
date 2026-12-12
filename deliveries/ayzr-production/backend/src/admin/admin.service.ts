import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.module';
import { SignalsService } from '../signals/signals.service';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { AdminUpdateUserDto, AdminCreateStaffDto } from './dto/admin.dto';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signalsService: SignalsService,
  ) {}

  async overview() {
    const [users, vips, signals, activeSignals, tickets, broadcasts, reports] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { tier: 'VIP_GOLD' } }),
        this.prisma.signal.count(),
        this.prisma.signal.count({ where: { status: 'ACTIVE' } }),
        this.prisma.supportTicket.count({ where: { status: { not: 'CLOSED' } } }),
        this.prisma.analystBroadcast.count(),
        this.prisma.dailyReport.count(),
      ]);
    return {
      users,
      vipGoldUsers: vips,
      signals,
      activeSignals,
      openTickets: tickets,
      broadcasts,
      reports,
    };
  }

  async listUsers(search?: string, take = 100) {
    const users = await this.prisma.user.findMany({
      where: search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { fullName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      orderBy: { createdAt: 'desc' },
      take: Math.min(take, 200),
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        tier: true,
        tierExpiresAt: true,
        isBanned: true,
        createdAt: true,
        _count: { select: { signalRegistrations: true } },
      },
    });
    return { users };
  }

  async updateUser(actor: AuthUserPayload, userId: string, dto: AdminUpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('USER_NOT_FOUND');
    if (user.role === 'SUPER_ADMIN' && actor.id !== userId && (dto.isBanned || dto.tier)) {
      throw new BadRequestException('CANNOT_MODIFY_SUPER_ADMIN');
    }

    const tierExpiresAt =
      dto.tierExpiresAt === undefined
        ? undefined
        : dto.tierExpiresAt === null
          ? null
          : new Date(`${dto.tierExpiresAt}T23:59:59.000Z`);

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.tier !== undefined ? { tier: dto.tier } : {}),
        ...(tierExpiresAt !== undefined ? { tierExpiresAt } : {}),
        ...(dto.isBanned !== undefined ? { isBanned: dto.isBanned } : {}),
      },
    });
    return {
      user: {
        id: updated.id,
        fullName: updated.fullName,
        email: updated.email,
        role: updated.role,
        tier: updated.tier,
        tierExpiresAt: updated.tierExpiresAt,
        isBanned: updated.isBanned,
      },
    };
  }

  async listStaff() {
    const staff = await this.prisma.user.findMany({
      where: { role: { in: ['SUPER_ADMIN', 'ANALYST', 'SUPPORT_AGENT'] } },
      select: { id: true, fullName: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    return { staff };
  }

  async createStaff(dto: AdminCreateStaffDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new BadRequestException('EMAIL_ALREADY_IN_USE');
    const staff = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        passwordHash: await bcrypt.hash(dto.password, 12),
        role: dto.role,
        tier: 'VIP_GOLD',
      },
    });
    return { staff: { id: staff.id, email: staff.email, role: staff.role } };
  }

  /** Deletes a staff account (SUPER_ADMIN accounts cannot be removed here). */
  async removeStaff(actorId: string, staffId: string) {
    const staff = await this.prisma.user.findUnique({ where: { id: staffId } });
    if (!staff) throw new NotFoundException('USER_NOT_FOUND');
    if (staff.role === 'SUPER_ADMIN') {
      throw new BadRequestException('CANNOT_DELETE_SUPER_ADMIN');
    }
    if (actorId === staffId) throw new BadRequestException('CANNOT_DELETE_SELF');
    await this.prisma.user.delete({ where: { id: staffId } });
    return { ok: true };
  }

  /** Instant boost mode of the Smart Drip Growth Booster (+N now). */
  async instantBoost(signalId: string, likes: number, registrations: number) {
    const signal = await this.prisma.signal.findUnique({ where: { id: signalId } });
    if (!signal) throw new NotFoundException('SIGNAL_NOT_FOUND');

    await this.prisma.signal.update({
      where: { id: signalId },
      data: {
        likesBoostOffset: { increment: Math.max(0, Math.round(likes)) },
        registrationsBoostOffset: { increment: Math.max(0, Math.round(registrations)) },
      },
    });
    const counters = await this.signalsService.publicCounters(signalId);
    return { signalId, boostedBy: { likes, registrations }, ...counters };
  }

  async listSignalsForAdmin(take = 100) {
    const signals = await this.prisma.signal.findMany({
      orderBy: { publishedAt: 'desc' },
      take: Math.min(take, 200),
      include: {
        analyst: { select: { fullName: true } },
        _count: { select: { likes: true, registrations: true } },
      },
    });
    return {
      signals: signals.map((s) => ({
        id: s.id,
        symbol: s.symbol,
        direction: s.direction,
        status: s.status,
        entryPrice: Number(s.entryPrice),
        tp1Price: Number(s.tp1Price),
        tp2Price: s.tp2Price === null ? null : Number(s.tp2Price),
        tp3Price: s.tp3Price === null ? null : Number(s.tp3Price),
        slPrice: Number(s.slPrice),
        breakEvenPrice: s.breakEvenPrice === null ? null : Number(s.breakEvenPrice),
        pipsResult: s.pipsResult,
        minTier: s.minTier,
        analyst: s.analyst.fullName,
        likes: s._count.likes + s.likesBoostOffset,
        registrations: s._count.registrations + s.registrationsBoostOffset,
        likesBoostOffset: s.likesBoostOffset,
        registrationsBoostOffset: s.registrationsBoostOffset,
        publishedAt: s.publishedAt,
      })),
    };
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.module';
import { UpdateNotificationPreferencesDto, UpdateProfileDto } from './dto/users.dto';
import { toPublicUser } from '../auth/auth.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.preferredLang !== undefined ? { preferredLang: dto.preferredLang } : {}),
        ...(dto.themeMode !== undefined ? { themeMode: dto.themeMode } : {}),
      },
    });
    return { user: toPublicUser(user) };
  }

  async getNotificationPreferences(userId: string) {
    const prefs = await this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    return { notificationPreferences: prefs };
  }

  async updateNotificationPreferences(userId: string, dto: UpdateNotificationPreferencesDto) {
    const prefs = await this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {
        ...(dto.notifyNewSignals !== undefined ? { notifyNewSignals: dto.notifyNewSignals } : {}),
        ...(dto.notifyTpHits !== undefined ? { notifyTpHits: dto.notifyTpHits } : {}),
        ...(dto.notifyBreakEven !== undefined ? { notifyBreakEven: dto.notifyBreakEven } : {}),
        ...(dto.notifyDailyReports !== undefined
          ? { notifyDailyReports: dto.notifyDailyReports }
          : {}),
        ...(dto.notifyAnalystBroadcasts !== undefined
          ? { notifyAnalystBroadcasts: dto.notifyAnalystBroadcasts }
          : {}),
      },
      create: {
        userId,
        ...(dto.notifyNewSignals !== undefined ? { notifyNewSignals: dto.notifyNewSignals } : {}),
        ...(dto.notifyTpHits !== undefined ? { notifyTpHits: dto.notifyTpHits } : {}),
        ...(dto.notifyBreakEven !== undefined ? { notifyBreakEven: dto.notifyBreakEven } : {}),
        ...(dto.notifyDailyReports !== undefined
          ? { notifyDailyReports: dto.notifyDailyReports }
          : {}),
        ...(dto.notifyAnalystBroadcasts !== undefined
          ? { notifyAnalystBroadcasts: dto.notifyAnalystBroadcasts }
          : {}),
      },
    });
    return { notificationPreferences: prefs };
  }

  /** Registers/updates the device FCM token (called on every app start + token refresh). */
  async updateFcmToken(userId: string, fcmToken: string | null) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { fcmToken },
    });
    return { ok: true };
  }

  /** Bilingual users list is admin-only; profile fetch used by /users/me. */
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { notificationPreference: true },
    });
    if (!user) throw new NotFoundException('USER_NOT_FOUND');
    return { user: toPublicUser(user), notificationPreferences: user.notificationPreference };
  }
}

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.module';
import type { UserRole, SubscriptionTier } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  tier: SubscriptionTier;
  type: 'access' | 'refresh';
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async signAccessToken(payload: Omit<JwtPayload, 'type'>): Promise<string> {
    return this.jwt.signAsync(
      { ...payload, type: 'access' },
      { expiresIn: this.config.get<string>('jwtExpiresIn') ?? '24h' },
    );
  }

  async signRefreshToken(payload: Omit<JwtPayload, 'type'>): Promise<string> {
    return this.jwt.signAsync(
      { ...payload, type: 'refresh' },
      { expiresIn: this.config.get<string>('jwtRefreshExpiresIn') ?? '30d' },
    );
  }

  verifyRefreshToken(token: string): Promise<JwtPayload> {
    return this.jwt.verifyAsync<JwtPayload>(token);
  }

  /** Loads the full profile for any JWT subject — used by the Socket.IO handshake. */
  loadUser(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: { notificationPreference: true },
    });
  }
}

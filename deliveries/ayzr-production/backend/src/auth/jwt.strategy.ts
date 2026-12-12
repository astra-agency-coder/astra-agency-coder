import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../common/prisma/prisma.module';
import { JwtPayload } from '../common/auth/token.service';

export interface AuthUserPayload {
  id: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ANALYST' | 'SUPPORT_AGENT' | 'USER';
  tier: 'FREE' | 'PRO' | 'VIP_GOLD';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET ?? 'ayzr-dev-secret',
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUserPayload> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, tier: true, isBanned: true },
    });
    if (!user || user.isBanned) {
      throw new Error('ACCOUNT_UNAVAILABLE');
    }
    return { id: user.id, email: user.email, role: user.role, tier: user.tier };
  }
}

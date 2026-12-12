import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../common/prisma/prisma.module';
import { TokenService, JwtPayload } from '../common/auth/token.service';
import { LoginDto, GoogleSignInDto, RegisterDto } from './dto/auth.dto';
import type { User } from '@prisma/client';

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  tier: string;
  tierExpiresAt: Date | null;
  preferredLang: string;
  themeMode: string;
  isBanned: boolean;
  createdAt: Date;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    tier: user.tier,
    tierExpiresAt: user.tierExpiresAt,
    preferredLang: user.preferredLang,
    themeMode: user.themeMode,
    isBanned: user.isBanned,
    createdAt: user.createdAt,
  };
}

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client();

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new BadRequestException('EMAIL_ALREADY_IN_USE');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        passwordHash,
        role: 'USER',
        tier: 'FREE',
        preferredLang: 'ar',
        themeMode: 'dark',
      },
    });
    await this.prisma.notificationPreference.create({
      data: { userId: user.id },
    });
    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) throw new UnauthorizedException('INVALID_CREDENTIALS');
    if (user.isBanned) throw new ForbiddenException('ACCOUNT_BANNED');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('INVALID_CREDENTIALS');
    return this.issueTokens(user);
  }

  /** Google One-Tap: verifies the ID token with Google, then upserts the account. */
  async googleSignIn(dto: GoogleSignInDto): Promise<AuthResult> {
    const clientId = this.config.get<string>('googleClientId');
    if (!clientId) throw new BadRequestException('GOOGLE_SIGNIN_NOT_CONFIGURED');

    let ticket;
    try {
      ticket = await this.googleClient.verifyIdToken({
        idToken: dto.idToken,
        audience: clientId,
      });
    } catch {
      throw new UnauthorizedException('INVALID_GOOGLE_TOKEN');
    }
    const payload = ticket.getPayload();
    if (!payload?.email) throw new UnauthorizedException('INVALID_GOOGLE_TOKEN');

    const email = payload.email.toLowerCase();
    let user = await this.prisma.user.findUnique({ where: { email } });
    if (user?.isBanned) throw new ForbiddenException('ACCOUNT_BANNED');

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          fullName: payload.name?.slice(0, 120) ?? email.split('@')[0],
          email,
          googleId: payload.sub,
          role: 'USER',
          tier: 'FREE',
        },
      });
      await this.prisma.notificationPreference.create({
        data: { userId: user.id },
      });
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { googleId: payload.sub },
      });
    }
    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken);
    } catch {
      throw new UnauthorizedException('INVALID_REFRESH_TOKEN');
    }
    if (payload.type !== 'refresh') throw new UnauthorizedException('INVALID_REFRESH_TOKEN');
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.isBanned) throw new UnauthorizedException('INVALID_REFRESH_TOKEN');
    return this.issueTokens(user);
  }

  private async issueTokens(user: User): Promise<AuthResult> {
    const base = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tier: user.tier,
    };
    const [accessToken, refreshToken] = await Promise.all([
      this.tokens.signAccessToken(base),
      this.tokens.signRefreshToken(base),
    ]);
    return { accessToken, refreshToken, user: toPublicUser(user) };
  }
}

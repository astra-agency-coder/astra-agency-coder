import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { configuration } from './common/config/configuration';
import { AuthCoreModule } from './common/auth/auth-core.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { RedisModule } from './common/redis/redis.module';
import { FcmModule } from './common/fcm/fcm.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { HealthController } from './health.controller';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { SignalsModule } from './signals/signals.module';
import { BroadcastsModule } from './broadcasts/broadcasts.module';
import { BannersModule } from './banners/banners.module';
import { ReportsModule } from './reports/reports.module';
import { SupportModule } from './support/support.module';
import { StatsModule } from './stats/stats.module';
import { SessionsModule } from './sessions/sessions.module';
import { AdminModule } from './admin/admin.module';
import { DripModule } from './drip/drip.module';
import { WebsocketModule } from './websocket/websocket.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    AuthCoreModule,
    PrismaModule,
    RedisModule,
    FcmModule,
    WebsocketModule,
    DripModule,
    AuthModule,
    UsersModule,
    SignalsModule,
    BroadcastsModule,
    BannersModule,
    ReportsModule,
    SupportModule,
    StatsModule,
    SessionsModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }, { provide: APP_GUARD, useClass: RolesGuard }],
})
export class AppModule {}

import { Body, Controller, Get, Post } from '@nestjs/common';
import { Roles } from '../common/decorators';
import { SessionsService } from './sessions.service';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../common/prisma/prisma.module';

class CreateEconomicEventDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  titleAr!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  titleEn!: string;

  @IsIn(['USD', 'EUR', 'GBP'])
  currency!: string;

  @IsIn(['HIGH', 'MEDIUM', 'LOW'])
  impact!: string;

  /** ISO-8601 timestamp. */
  @IsString()
  eventTime!: string;
}

@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly sessionsService: SessionsService,
    private readonly prisma: PrismaService,
  ) {}

  /** Active gold session + next high-impact news countdowns. */
  @Get('pulse')
  pulse() {
    return this.sessionsService.pulse();
  }

  @Post('events')
  @Roles('SUPER_ADMIN', 'ANALYST')
  async createEvent(@Body() dto: CreateEconomicEventDto) {
    const eventTime = new Date(dto.eventTime);
    const event = await this.prisma.economicEvent.create({
      data: {
        titleAr: dto.titleAr,
        titleEn: dto.titleEn,
        currency: dto.currency,
        impact: dto.impact,
        eventTime,
      },
    });
    return { event };
  }
}

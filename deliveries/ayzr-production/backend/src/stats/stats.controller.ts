import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { StatsService } from './stats.service';

@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  /** Monthly personal ledger (?month=YYYY-MM, defaults to current month). */
  @Get('me/ledger')
  ledger(@CurrentUser() auth: AuthUserPayload, @Query('month') month?: string) {
    return this.statsService.myLedger(auth, month);
  }

  @Get('me/lifetime')
  lifetime(@CurrentUser() auth: AuthUserPayload) {
    return this.statsService.lifetimeTotals(auth);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { SignalsService } from './signals.service';
import {
  CreateSignalDto,
  RegisterTradeDto,
  TriggerEventDto,
  UpdateSignalDto,
} from './dto/signals.dto';

@Controller('signals')
export class SignalsController {
  constructor(private readonly signalsService: SignalsService) {}

  @Get()
  list(
    @CurrentUser() auth: AuthUserPayload,
    @Query('scope') scope?: 'today' | 'week' | 'all',
  ) {
    return this.signalsService.listSignals(auth, scope);
  }

  @Get(':id')
  detail(@CurrentUser() auth: AuthUserPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.signalsService.getSignal(auth, id);
  }

  @Post()
  @Roles('ANALYST', 'SUPER_ADMIN')
  create(@CurrentUser() auth: AuthUserPayload, @Body() dto: CreateSignalDto) {
    return this.signalsService.createSignal(auth, dto);
  }

  @Patch(':id')
  @Roles('ANALYST', 'SUPER_ADMIN')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSignalDto) {
    return this.signalsService.updateSignal(id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.signalsService.deleteSignal(id);
  }

  /** "أحببته" — on-card like toggle with a live counter. */
  @Post(':id/like')
  like(@CurrentUser() auth: AuthUserPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.signalsService.toggleLike(auth, id);
  }

  /** "سجلت التوصية" — logs the trade into the Personal Trader Performance Ledger. */
  @Post(':id/register')
  register(
    @CurrentUser() auth: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegisterTradeDto,
  ) {
    return this.signalsService.registerTrade(auth, id, dto.lotSize);
  }

  /** One-click analyst macro trigger ([TP1 Hit] / [Break-Even] / ...). */
  @Post(':id/trigger')
  @Roles('ANALYST', 'SUPER_ADMIN')
  trigger(
    @CurrentUser() auth: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TriggerEventDto,
  ) {
    return this.signalsService.triggerEvent(auth, id, dto);
  }
}

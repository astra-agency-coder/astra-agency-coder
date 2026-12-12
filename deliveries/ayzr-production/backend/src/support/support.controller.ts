import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Roles, CurrentUser } from '../common/decorators';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { SupportService } from './support.service';
import { CreateTicketDto, PostMessageDto, UpdateTicketStatusDto } from './dto/support.dto';

@Controller('support')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  /** Tier-prioritized queue — VIP Gold floats to the top automatically. */
  @Get('tickets')
  queue(
    @CurrentUser() auth: AuthUserPayload,
    @Query('status') status?: 'OPEN' | 'ANSWERED' | 'CLOSED',
  ) {
    return this.supportService.listQueue(auth, status);
  }

  @Post('tickets')
  createTicket(@CurrentUser() auth: AuthUserPayload, @Body() dto: CreateTicketDto) {
    return this.supportService.createTicket(auth, dto);
  }

  @Get('tickets/:id')
  messages(@CurrentUser() auth: AuthUserPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.supportService.getTicketMessages(auth, id);
  }

  @Post('tickets/:id/messages')
  postMessage(
    @CurrentUser() auth: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostMessageDto,
  ) {
    return this.supportService.postMessage(auth, id, dto);
  }

  @Patch('tickets/:id/status')
  @Roles('SUPER_ADMIN', 'SUPPORT_AGENT', 'ANALYST')
  updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTicketStatusDto) {
    return this.supportService.updateStatus(id, dto);
  }
}

import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ParseOptionalIntPipe } from '../common/pipes/parse-optional-int.pipe';
import { Roles, CurrentUser } from '../common/decorators';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { BroadcastsService } from './broadcasts.service';
import { BroadcastReactionDto, CreateBroadcastDto } from './dto/broadcasts.dto';

@Controller('broadcasts')
export class BroadcastsController {
  constructor(private readonly broadcastsService: BroadcastsService) {}

  @Get()
  list(@CurrentUser() auth: AuthUserPayload, @Query('take', new ParseOptionalIntPipe(50)) take?: number) {
    return this.broadcastsService.listBroadcasts(auth, take);
  }

  @Post()
  @Roles('ANALYST', 'SUPER_ADMIN')
  create(@CurrentUser() auth: AuthUserPayload, @Body() dto: CreateBroadcastDto) {
    return this.broadcastsService.createBroadcast(auth, dto);
  }

  @Post(':id/react')
  react(
    @CurrentUser() auth: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BroadcastReactionDto,
  ) {
    return this.broadcastsService.react(auth, id, dto.reaction);
  }
}

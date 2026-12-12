import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ParseOptionalIntPipe } from '../common/pipes/parse-optional-int.pipe';
import { Roles, CurrentUser } from '../common/decorators';
import { AdminService } from './admin.service';
import { DripService } from '../drip/drip.service';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { AdminUpdateUserDto, AdminCreateStaffDto } from './dto/admin.dto';
import { IsInt, IsOptional, IsString, Max, Min, MaxLength } from 'class-validator';

class InstantBoostDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  likes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  registrations?: number;
}

class DripBoostDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  likesTarget?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  registrationsTarget?: number;

  /** Organic drip window in minutes (20–45 recommended). */
  @IsInt()
  @Min(1)
  @Max(120)
  durationMinutes!: number;
}

class DeleteSignalBody {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  confirm?: string;
}

@Controller('admin')
@Roles('SUPER_ADMIN', 'ANALYST')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly dripService: DripService,
  ) {}

  @Get('overview')
  overview() {
    return this.adminService.overview();
  }

  @Get('users')
  listUsers(@Query('search') search?: string, @Query('take', new ParseOptionalIntPipe()) take?: number) {
    return this.adminService.listUsers(search, take ?? 100);
  }

  @Patch('users/:id')
  updateUser(
    @CurrentUser() auth: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.adminService.updateUser(auth, id, dto);
  }

  @Get('staff')
  @Roles('SUPER_ADMIN')
  listStaff() {
    return this.adminService.listStaff();
  }

  @Post('staff')
  @Roles('SUPER_ADMIN')
  createStaff(@Body() dto: AdminCreateStaffDto) {
    return this.adminService.createStaff(dto);
  }

  @Delete('staff/:id')
  @Roles('SUPER_ADMIN')
  removeStaff(@CurrentUser('id') actorId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.removeStaff(actorId, id);
  }

  @Get('signals')
  listSignals(@Query('take', new ParseOptionalIntPipe()) take?: number) {
    return this.adminService.listSignalsForAdmin(take ?? 100);
  }

  /** Smart Drip — instant mode: add +N likes / registrations right now. */
  @Post('signals/:id/boost')
  instantBoost(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstantBoostDto,
  ) {
    return this.adminService.instantBoost(id, dto.likes ?? 0, dto.registrations ?? 0);
  }

  /** Smart Drip — organic curve mode: targets dripped over N minutes. */
  @Post('signals/:id/drip')
  dripBoost(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DripBoostDto) {
    return this.dripService.startDripBoost({
      signalId: id,
      likesTarget: dto.likesTarget ?? 0,
      registrationsTarget: dto.registrationsTarget ?? 0,
      durationMinutes: dto.durationMinutes,
    });
  }

  @Post('signals/:id/drip/cancel')
  cancelDrip(@Param('id', ParseUUIDPipe) id: string, @Body() _dto: DeleteSignalBody) {
    return this.dripService.cancelDrip(id).then(() => ({ ok: true }));
  }
}

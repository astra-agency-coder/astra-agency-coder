import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Roles, Public } from '../common/decorators';
import { BannersService } from './banners.service';
import { UpsertBannerDto } from './dto/banners.dto';

@Controller('banners')
export class BannersController {
  constructor(private readonly bannersService: BannersService) {}

  @Public()
  @Get()
  listActive() {
    return this.bannersService.listActive();
  }

  @Get('all')
  @Roles('SUPER_ADMIN', 'ANALYST')
  listAll() {
    return this.bannersService.listAll();
  }

  @Post()
  @Roles('SUPER_ADMIN')
  create(@Body() dto: UpsertBannerDto) {
    return this.bannersService.create(dto);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpsertBannerDto) {
    return this.bannersService.update(id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.bannersService.remove(id);
  }
}

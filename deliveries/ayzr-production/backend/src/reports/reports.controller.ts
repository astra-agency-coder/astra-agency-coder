import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { Roles, CurrentUser } from '../common/decorators';
import { AuthUserPayload } from '../auth/jwt.strategy';
import { ReportsService, UpsertReportDto } from './reports.service';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

class UpsertReportRequest {
  @IsDateString()
  reportDate!: string;

  @IsString()
  @MaxLength(4000)
  summaryAr!: string;

  @IsString()
  @MaxLength(4000)
  summaryEn!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  supportLevels?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  resistanceLevels?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  outlookAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  outlookEn?: string;
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  list() {
    return this.reportsService.listReports();
  }

  @Get('today')
  today() {
    return this.reportsService.todayReport();
  }

  /** One-tap "تحميل التقرير PDF" — personalized with the anti-leak watermark. */
  @Get(':id/pdf')
  downloadPdf(
    @CurrentUser() auth: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    return this.reportsService.downloadPdf(auth, id);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.getReport(id);
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ANALYST')
  upsert(@Body() dto: UpsertReportRequest) {
    return this.reportsService.upsert(dto as UpsertReportDto);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'ANALYST')
  patch(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpsertReportRequest) {
    // Upsert-by-date keeps one authoritative report per day; the id is kept for
    // REST consistency with the frontend clients.
    void id;
    return this.reportsService.upsert(dto as UpsertReportDto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.remove(id);
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.module';
import { EventsGateway } from '../websocket/events.gateway';
import { ReportsPdfService } from './reports-pdf.service';
import { AuthUserPayload } from '../auth/jwt.strategy';

export class UpsertReportDto {
  reportDate!: string;
  summaryAr!: string;
  summaryEn!: string;
  supportLevels?: string | null;
  resistanceLevels?: string | null;
  outlookAr?: string | null;
  outlookEn?: string | null;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: EventsGateway,
    private readonly pdf: ReportsPdfService,
  ) {}

  async listReports(limit = 30) {
    const reports = await this.prisma.dailyReport.findMany({
      orderBy: { reportDate: 'desc' },
      take: Math.min(limit, 100),
    });
    return { reports };
  }

  async todayReport() {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const report = await this.prisma.dailyReport.findFirst({
      where: { reportDate: { gte: today } },
      orderBy: { reportDate: 'desc' },
    });
    return { report };
  }

  async getReport(id: string) {
    const report = await this.prisma.dailyReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('REPORT_NOT_FOUND');
    return { report };
  }

  /** Upsert by date — one authoritative report per day. */
  async upsert(dto: UpsertReportDto) {
    const reportDate = new Date(`${dto.reportDate}T00:00:00.000Z`);
    if (Number.isNaN(reportDate.getTime())) throw new BadRequestException('INVALID_DATE');

    const report = await this.prisma.dailyReport.upsert({
      where: { reportDate: reportDate },
      update: {
        summaryAr: dto.summaryAr,
        summaryEn: dto.summaryEn,
        supportLevels: dto.supportLevels ?? null,
        resistanceLevels: dto.resistanceLevels ?? null,
        outlookAr: dto.outlookAr ?? null,
        outlookEn: dto.outlookEn ?? null,
      },
      create: {
        reportDate,
        summaryAr: dto.summaryAr,
        summaryEn: dto.summaryEn,
        supportLevels: dto.supportLevels ?? null,
        resistanceLevels: dto.resistanceLevels ?? null,
        outlookAr: dto.outlookAr ?? null,
        outlookEn: dto.outlookEn ?? null,
      },
    });
    this.gateway.emitNewReport(report);
    return { report };
  }

  async remove(id: string) {
    await this.ensureExists(id);
    await this.prisma.dailyReport.delete({ where: { id } });
    return { ok: true };
  }

  /** Personalized PDF: one-tap "تحميل التقرير PDF" with the anti-leak watermark. */
  async downloadPdf(auth: AuthUserPayload, id: string): Promise<StreamableFile> {
    const report = await this.prisma.dailyReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('REPORT_NOT_FOUND');

    const buffer = await this.pdf.buildReportPdf({
      report,
      userId: auth.id,
      lang: 'both',
    });
    const filename = `AYZR-Daily-Report-${report.reportDate.toISOString().slice(0, 10)}.pdf`;
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  private async ensureExists(id: string) {
    const report = await this.prisma.dailyReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('REPORT_NOT_FOUND');
    return report;
  }
}

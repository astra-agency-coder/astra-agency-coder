import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import PDFDocument from 'pdfkit';
import { createHash } from 'crypto';
import { shapeArabic } from '../common/utils/arabic-text.util';
import { watermarkHash } from '../common/utils/trading.util';
import { DailyReport } from '@prisma/client';

const GOLD = '#D4AF37';
const INK = '#131C26';
const MUTED = '#64748B';
const EMERALD = '#10B981';
const CRIMSON = '#EF4444';

const FONT_AR_BODY = 'assets/fonts/NotoNaskhArabic-Regular.ttf';
const FONT_AR_HEAD = 'assets/fonts/NotoKufiArabic-Regular.ttf';

export interface PdfReportInput {
  report: DailyReport;
  userId: string;
  lang: 'ar' | 'en' | 'both';
}

@Injectable()
export class ReportsPdfService {
  constructor(private readonly config: ConfigService) {}

  /** Builds the personalized, watermarked daily report PDF for one user. */
  async buildReportPdf(input: PdfReportInput): Promise<Buffer> {
    const { report, userId } = input;
    const hash = watermarkHash(userId, this.config.get<string>('watermarkSalt') ?? '');
    const printed = `AYZR-${hash}`;

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 48, bottom: 56, left: 48, right: 48 },
      info: {
        Title: `AYZR Daily Report — ${this.fmtDate(report.reportDate)}`,
        Author: 'AYZR',
        Subject: 'Daily Gold Market Report',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    this.drawWatermark(doc, printed);
    this.drawHeader(doc, report);
    this.drawSummary(doc, report, input.lang);
    this.drawLevels(doc, report);
    this.drawOutlook(doc, report, input.lang);
    this.drawFooter(doc, printed);

    doc.end();
    return done;
  }

  private drawWatermark(doc: PDFKit.PDFDocument, printed: string): void {
    const withOpacity = doc as PDFKit.PDFDocument & { opacity(v: number): void };
    doc.save();
    withOpacity.opacity(0.05);
    doc.fillColor(GOLD);
    doc.font('Helvetica-Bold').fontSize(26);
    for (let x = 30; x <= 560; x += 190) {
      for (let y = 80; y <= 800; y += 150) {
        doc
          .save()
          .translate(x, y)
          .rotate(-30, { origin: [0, 0] })
          .text(printed, 0, 0, { lineBreak: false });
        doc.restore();
      }
    }
    withOpacity.opacity(1);
    doc.restore();

    // Corner badge (visibly small but permanent anti-leak identifier).
    withOpacity.opacity(0.35);
    doc.fillColor(MUTED).font('Helvetica').fontSize(8);
    doc.text(printed, 470, 30, { lineBreak: false, align: 'left' });
    withOpacity.opacity(1);
  }

  private drawHeader(doc: PDFKit.PDFDocument, report: DailyReport): void {
    const top = doc.page.margins.top;
    doc.rect(48, top - 12, 499, 64).fill('#0B1118');
    doc.font(FONT_AR_HEAD).fillColor(GOLD).fontSize(20);
    this.arabic(doc, 'التقرير اليومي الشامل', 66, top + 8, { width: 300, align: 'right' });
    doc.font('Helvetica-Bold').fillColor('#F8FAFC').fontSize(11);
    doc.text('AYZR — DAILY MARKET REPORT', 66, top + 36, { width: 300, lineBreak: false });

    doc.font('Helvetica-Bold').fillColor(GOLD).fontSize(16);
    const dateText = this.fmtDate(report.reportDate);
    doc.text(dateText, 366, top + 16, { width: 160, align: 'right', lineBreak: false });

    doc.moveDown(1.2);
  }

  private drawSummary(doc: PDFKit.PDFDocument, report: DailyReport, lang: PdfReportInput['lang']): void {
    this.sectionTitle(doc, 'تحليل الذهب والعملات الرقمية', 'Gold & Crypto Analysis');
    this.card(doc, () => {
      if (lang !== 'en') {
        doc.font(FONT_AR_BODY).fillColor(INK).fontSize(12);
        this.arabicWrapped(doc, report.summaryAr, { rtl: true });
        doc.moveDown(0.6);
      }
      if (lang !== 'ar') {
        doc.font('Helvetica').fillColor(INK).fontSize(10.5);
        doc.text(report.summaryEn, { lineGap: 2 });
      }
    });
  }

  private drawLevels(doc: PDFKit.PDFDocument, report: DailyReport): void {
    this.sectionTitle(doc, 'المستويات الرئيسية', 'Key Support & Resistance');
    this.card(doc, () => {
      const supports = this.parseLevels(report.supportLevels);
      const resistances = this.parseLevels(report.resistanceLevels);
      doc.font('Helvetica-Bold').fontSize(10).fillColor(EMERALD);
      doc.text('SUPPORT (الدعم)', 64, doc.y, { continued: false });
      supports.forEach((level, i) => {
        doc
          .roundedRect(420, doc.y - 3, 110, 18, 6)
          .fillOpacity(0.12)
          .fill(EMERALD)
          .fillOpacity(1);
        doc.fillColor(EMERALD).font('Helvetica-Bold').fontSize(10);
        doc.text(level, 420, doc.y + 1, { width: 110, align: 'center', lineBreak: false });
        doc.moveDown(0.35);
        void i;
      });
      doc.moveDown(0.4);
      doc.font('Helvetica-Bold').fontSize(10).fillColor(CRIMSON);
      doc.text('RESISTANCE (المقاومة)');
      resistances.forEach((level) => {
        doc
          .roundedRect(420, doc.y - 3, 110, 18, 6)
          .fillOpacity(0.12)
          .fill(CRIMSON)
          .fillOpacity(1);
        doc.fillColor(CRIMSON).font('Helvetica-Bold').fontSize(10);
        doc.text(level, 420, doc.y + 1, { width: 110, align: 'center', lineBreak: false });
        doc.moveDown(0.35);
      });
      if (supports.length === 0 && resistances.length === 0) {
        doc.font('Helvetica').fillColor(MUTED).fontSize(10);
        doc.text('Levels not provided for this report.');
      }
    });
  }

  private drawOutlook(doc: PDFKit.PDFDocument, report: DailyReport, lang: PdfReportInput['lang']): void {
    if (!report.outlookAr && !report.outlookEn) return;
    this.sectionTitle(doc, 'نبذة المحلل', 'Analyst Outlook');
    this.card(doc, () => {
      if (lang !== 'en' && report.outlookAr) {
        doc.font(FONT_AR_BODY).fillColor(INK).fontSize(12);
        this.arabicWrapped(doc, report.outlookAr, { rtl: true });
        doc.moveDown(0.6);
      }
      if (lang !== 'ar' && report.outlookEn) {
        doc.font('Helvetica').fillColor(INK).fontSize(10.5);
        doc.text(report.outlookEn, { lineGap: 2 });
      }
    });
  }

  private drawFooter(doc: PDFKit.PDFDocument, printed: string): void {
    const range = doc.page.margins;
    const y = doc.page.height - range.bottom - 24;
    doc.moveTo(48, y).lineTo(547, y).lineWidth(0.8).strokeColor('#CBD5E1').stroke();
    doc.font(FONT_AR_BODY).fontSize(9).fillColor(MUTED);
    this.arabic(
      doc,
      'نسخة شخصية مرخصة — يمنع التوجيه أو النشر خارج المنصة',
      48,
      y + 8,
      { width: 320, align: 'left' },
    );
    doc.font('Helvetica').fontSize(9).fillColor(MUTED);
    doc.text(`${printed} — Personalized licensed copy. Do not forward.`, 260, y + 8, {
      width: 287,
      align: 'right',
      lineBreak: false,
    });
  }

  private sectionTitle(doc: PDFKit.PDFDocument, ar: string, en: string): void {
    doc.moveDown(0.8);
    doc.font(FONT_AR_HEAD).fillColor(GOLD).fontSize(13);
    this.arabic(doc, ar, 48, doc.y, { width: 300, align: 'right' });
    doc.font('Helvetica-Bold').fillColor(MUTED).fontSize(9);
    doc.text(en.toUpperCase(), 48, doc.y - 16, { align: 'left', lineBreak: false });
    doc.moveDown(0.4);
  }

  private card(doc: PDFKit.PDFDocument, content: () => void): void {
    const startY = doc.y;
    content();
    const endY = doc.y;
    doc.save();
    doc.roundedRect(48, startY - 6, 499, Math.max(endY - startY + 18, 40), 8)
      .lineWidth(1)
      .strokeColor('#E2E8F0')
      .fillOpacity(0.04)
      .fill(GOLD)
      .fillOpacity(1)
      .stroke();
    doc.restore();
    doc.y = endY + 26;
  }

  /** Renders pre-shaped Arabic right-aligned. */
  private arabic(
    doc: PDFKit.PDFDocument,
    text: string,
    x: number,
    y: number,
    opts: { width: number; align?: 'left' | 'right' | 'center' },
  ): void {
    doc.text(shapeArabic(text), x, y, { ...opts, lineBreak: true });
  }

  private arabicWrapped(
    doc: PDFKit.PDFDocument,
    text: string,
    _opts: { rtl: boolean },
  ): void {
    doc.text(shapeArabic(text), { width: 479, align: 'justify', lineGap: 3 });
  }

  private parseLevels(raw: string | null): string[] {
    if (!raw) return [];
    return raw
      .split(/[|,؛;]/)
      .map((v) => v.trim())
      .filter((v) => v.length > 0)
      .slice(0, 4);
  }

  private fmtDate(d: Date): string {
    return d.toISOString().slice(0, 10);
  }
}

// pdfkit ships CJS; keep typings compatible.

export function sha(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 6).toUpperCase();
}

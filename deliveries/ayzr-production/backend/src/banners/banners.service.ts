import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.module';
import { UpsertBannerDto } from './dto/banners.dto';

@Injectable()
export class BannersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active banners for the mobile home carousel. */
  async listActive() {
    const banners = await this.prisma.promoBanner.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return { banners };
  }

  /** Full list (including inactive) for the admin CMS. */
  async listAll() {
    const banners = await this.prisma.promoBanner.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    return { banners };
  }

  async create(dto: UpsertBannerDto) {
    const banner = await this.prisma.promoBanner.create({
      data: {
        titleAr: dto.titleAr,
        titleEn: dto.titleEn,
        subtitleAr: dto.subtitleAr ?? null,
        subtitleEn: dto.subtitleEn ?? null,
        ctaTextAr: dto.ctaTextAr ?? null,
        ctaTextEn: dto.ctaTextEn ?? null,
        actionUrl: dto.actionUrl ?? null,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
    });
    return { banner };
  }

  async update(id: string, dto: UpsertBannerDto) {
    await this.ensureExists(id);
    const banner = await this.prisma.promoBanner.update({
      where: { id },
      data: {
        ...(dto.titleAr !== undefined ? { titleAr: dto.titleAr } : {}),
        ...(dto.titleEn !== undefined ? { titleEn: dto.titleEn } : {}),
        ...(dto.subtitleAr !== undefined ? { subtitleAr: dto.subtitleAr } : {}),
        ...(dto.subtitleEn !== undefined ? { subtitleEn: dto.subtitleEn } : {}),
        ...(dto.ctaTextAr !== undefined ? { ctaTextAr: dto.ctaTextAr } : {}),
        ...(dto.ctaTextEn !== undefined ? { ctaTextEn: dto.ctaTextEn } : {}),
        ...(dto.actionUrl !== undefined ? { actionUrl: dto.actionUrl } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return { banner };
  }

  async remove(id: string) {
    await this.ensureExists(id);
    await this.prisma.promoBanner.delete({ where: { id } });
    return { ok: true };
  }

  private async ensureExists(id: string) {
    const banner = await this.prisma.promoBanner.findUnique({ where: { id } });
    if (!banner) throw new NotFoundException('BANNER_NOT_FOUND');
    return banner;
  }
}

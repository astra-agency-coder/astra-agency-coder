import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/**
 * Query params reach the controller as strings, and the global ValidationPipe
 * (enableImplicitConversion) turns a missing numeric query param into NaN
 * instead of undefined — Prisma rejects both. Normalise to a real integer or
 * the declared fallback.
 */
@Injectable()
export class ParseOptionalIntPipe implements PipeTransform<unknown, number | undefined> {
  constructor(private readonly fallback?: number) {}

  transform(value: unknown): number | undefined {
    if (value === undefined || value === null || value === '') return this.fallback;
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return this.fallback;
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException('INVALID_QUERY_INT');
    }
    return parsed;
  }
}

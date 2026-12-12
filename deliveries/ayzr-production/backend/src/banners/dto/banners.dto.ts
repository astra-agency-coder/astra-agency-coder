import { IsBoolean, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpsertBannerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  titleAr!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  titleEn!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  subtitleAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  subtitleEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  ctaTextAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  ctaTextEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  actionUrl?: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

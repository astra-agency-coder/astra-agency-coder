import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateBroadcastDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  titleAr!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  titleEn!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(4000)
  bodyAr!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(4000)
  bodyEn!: string;

  /** Post category drives the in-app icon/color (news | signal | announcement). */
  @IsOptional()
  @IsIn(['news', 'signal', 'announcement'])
  category?: 'news' | 'signal' | 'announcement';
}

export class BroadcastReactionDto {
  @IsIn(['fire', 'like'])
  reaction!: 'fire' | 'like';
}

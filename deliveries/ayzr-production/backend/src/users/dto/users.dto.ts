import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsIn(['ar', 'en'])
  preferredLang?: 'ar' | 'en';

  @IsOptional()
  @IsIn(['dark', 'light'])
  themeMode?: 'dark' | 'light';
}

export class UpdateNotificationPreferencesDto {
  @IsOptional()
  @IsBoolean()
  notifyNewSignals?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyTpHits?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyBreakEven?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyDailyReports?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyAnalystBroadcasts?: boolean;
}

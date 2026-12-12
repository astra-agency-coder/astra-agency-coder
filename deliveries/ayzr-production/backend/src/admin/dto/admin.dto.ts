import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AdminUpdateUserDto {
  @IsOptional()
  @IsIn(['FREE', 'PRO', 'VIP_GOLD'])
  tier?: 'FREE' | 'PRO' | 'VIP_GOLD';

  @IsOptional()
  @IsString()
  /** ISO date, e.g. 2026-12-31. */
  tierExpiresAt?: string | null;

  @IsOptional()
  @IsBoolean()
  isBanned?: boolean;
}

export class AdminBoostDto {
  @IsOptional()
  @IsIn(['ANALYST', 'SUPPORT_AGENT', 'USER', 'SUPER_ADMIN'])
  role?: 'ANALYST' | 'SUPPORT_AGENT' | 'USER' | 'SUPER_ADMIN';
}

export class AdminCreateStaffDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @IsIn(['ANALYST', 'SUPPORT_AGENT'])
  role!: 'ANALYST' | 'SUPPORT_AGENT';
}

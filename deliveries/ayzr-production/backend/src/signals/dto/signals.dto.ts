import { IsEnum, IsIn, IsNumber, IsOptional, IsPositive, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateSignalDto {
  @IsIn(['XAUUSD', 'XAGUSD', 'BTCUSD', 'ETHUSD', 'EURUSD', 'GBPUSD', 'USDJPY'])
  symbol!: string;

  @IsEnum(['BUY', 'SELL'])
  direction!: 'BUY' | 'SELL';

  @IsNumber()
  @IsPositive()
  entryPrice!: number;

  @IsNumber()
  @IsPositive()
  tp1Price!: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  tp2Price?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  tp3Price?: number;

  @IsNumber()
  @IsPositive()
  slPrice!: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  breakEvenPrice?: number;

  @IsOptional()
  @IsIn(['FREE', 'PRO', 'VIP_GOLD'])
  minTier?: 'FREE' | 'PRO' | 'VIP_GOLD';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  analystNoteAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  analystNoteEn?: string;
}

export class UpdateSignalDto {
  @IsOptional()
  @IsIn(['XAUUSD', 'XAGUSD', 'BTCUSD', 'ETHUSD', 'EURUSD', 'GBPUSD', 'USDJPY'])
  symbol?: string;

  @IsOptional()
  @IsEnum(['BUY', 'SELL'])
  direction?: 'BUY' | 'SELL';

  @IsOptional()
  @IsNumber()
  @IsPositive()
  entryPrice?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  tp1Price?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  tp2Price?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  tp3Price?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  slPrice?: number;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  breakEvenPrice?: number;

  @IsOptional()
  @IsIn(['FREE', 'PRO', 'VIP_GOLD'])
  minTier?: 'FREE' | 'PRO' | 'VIP_GOLD';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  analystNoteAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  analystNoteEn?: string;
}

export class RegisterTradeDto {
  /** Optional lot size the user computed with the in-card calculator. */
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  lotSize?: number;
}

export class TriggerEventDto {
  @IsEnum([
    'TP1_HIT',
    'TP2_HIT',
    'TP3_HIT',
    'BREAK_EVEN_SECURED',
    'BE_HIT',
    'SL_HIT',
    'CLOSED_MANUAL',
  ])
  eventType!: string;

  /** Optional manual pips for CLOSED_MANUAL (overrides automatic computation). */
  @IsOptional()
  @IsNumber()
  @Min(-100000)
  manualPips?: number;
}

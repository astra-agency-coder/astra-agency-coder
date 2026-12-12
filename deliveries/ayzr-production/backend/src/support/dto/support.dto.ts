import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateTicketDto {
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  subject!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  message!: string;
}

export class PostMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  message!: string;
}

export class UpdateTicketStatusDto {
  @IsIn(['OPEN', 'ANSWERED', 'CLOSED'])
  status!: 'OPEN' | 'ANSWERED' | 'CLOSED';
}

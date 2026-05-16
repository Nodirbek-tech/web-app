import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { DeliveryProviderAccountStatus } from '../enums/delivery-provider-account-status.enum';

export class SetProviderAccountStatusDto {
  @ApiProperty({ enum: DeliveryProviderAccountStatus })
  @IsEnum(DeliveryProviderAccountStatus)
  status: DeliveryProviderAccountStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

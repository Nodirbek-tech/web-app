import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DeliveryProviderAccountType } from '../enums/delivery-provider-account-type.enum';
import { DeliveryProviderAccountStatus } from '../enums/delivery-provider-account-status.enum';
import { DeliveryProviderSessionStatus } from '../enums/delivery-provider-session-status.enum';

export class ProviderAccountQueryDto {
  @ApiPropertyOptional({ enum: DeliveryProviderAccountType })
  @IsOptional()
  @IsEnum(DeliveryProviderAccountType)
  providerType?: DeliveryProviderAccountType;

  @ApiPropertyOptional({ enum: DeliveryProviderAccountStatus })
  @IsOptional()
  @IsEnum(DeliveryProviderAccountStatus)
  status?: DeliveryProviderAccountStatus;

  @ApiPropertyOptional({ enum: DeliveryProviderSessionStatus })
  @IsOptional()
  @IsEnum(DeliveryProviderSessionStatus)
  sessionStatus?: DeliveryProviderSessionStatus;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

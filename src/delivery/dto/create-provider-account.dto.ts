import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { DeliveryProviderAccountType } from '../enums/delivery-provider-account-type.enum';

export class CreateProviderAccountDto {
  @ApiProperty({ enum: DeliveryProviderAccountType })
  @IsEnum(DeliveryProviderAccountType)
  providerType: DeliveryProviderAccountType;

  @ApiProperty()
  @IsString()
  displayName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  inventoryAccountId?: string;

  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  priority?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  supportsStars?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  supportsPremium?: boolean;
}

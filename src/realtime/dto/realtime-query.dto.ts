import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RealtimeOrderQueryDto {
  @ApiPropertyOptional({ description: 'Order number to subscribe to' })
  @IsOptional()
  @IsString()
  orderNumber?: string;
}

export class AdminRealtimeQueryDto {
  @ApiPropertyOptional({ description: 'Admin JWT token (required since EventSource cannot send Authorization header)' })
  @IsOptional()
  @IsString()
  token?: string;
}

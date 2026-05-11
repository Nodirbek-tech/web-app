import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class ClickWebhookDto {
  @IsNumber()
  @Type(() => Number)
  click_trans_id: number;

  @IsNumber()
  @Type(() => Number)
  service_id: number;

  @IsNumber()
  @Type(() => Number)
  click_paydoc_id: number;

  @IsString()
  merchant_trans_id: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  merchant_prepare_id?: number;

  @IsNumber()
  @Type(() => Number)
  amount: number;

  @IsNumber()
  @Type(() => Number)
  action: number;

  @IsNumber()
  @Type(() => Number)
  error: number;

  @IsString()
  error_note: string;

  @IsString()
  sign_time: string;

  @IsString()
  sign_string: string;
}

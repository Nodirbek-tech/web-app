import { ApiProperty } from '@nestjs/swagger';
import { FulfillmentResponseDto } from './fulfillment-response.dto';

export class RetryFulfillmentResponseDto {
  @ApiProperty()
  message: string;

  @ApiProperty({ type: FulfillmentResponseDto })
  fulfillmentLog: FulfillmentResponseDto;
}

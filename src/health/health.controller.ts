import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthService } from './health.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Application health check' })
  @ApiResponse({
    status: 200,
    description: 'Returns application health status',
    schema: {
      example: {
        status: 'ok',
        uptime: 3600,
        uptimeFormatted: '0d 1h 0m 0s',
        timestamp: '2024-01-01T00:00:00.000Z',
        database: { status: 'connected' },
        version: '1.0.0',
        environment: 'development',
      },
    },
  })
  async check() {
    return this.healthService.check();
  }
}

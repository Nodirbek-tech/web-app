import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { QueueHealthService, type QueueHealthResult } from './queue-health.service';

@ApiTags('Admin Queues')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/queues')
export class QueueHealthController {
  constructor(private readonly queueHealthService: QueueHealthService) {}

  @Get('health')
  @ApiOperation({ summary: 'Redis and BullMQ queue health check' })
  @ApiResponse({
    status: 200,
    description: 'Returns Redis connectivity and demo queue job counts',
    schema: {
      example: {
        redis: { status: 'healthy', host: 'localhost', port: 6379 },
        queues: [
          {
            name: 'demo',
            status: 'healthy',
            counts: {
              waiting: 0,
              active: 0,
              completed: 0,
              failed: 0,
              delayed: 0,
              paused: 0,
            },
          },
        ],
        timestamp: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async health(): Promise<QueueHealthResult> {
    return this.queueHealthService.checkHealth();
  }
}

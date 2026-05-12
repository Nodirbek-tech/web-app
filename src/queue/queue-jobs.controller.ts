import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import {
  QueueJobService,
  type AdminQueueName,
  type QueueJobStatus,
  type QueueJobsQuery,
} from './queue-job.service';

const VALID_QUEUES = new Set<string>(['demo', 'fulfillment', 'referrals', 'payments', 'reconciliation', 'dlq', 'all']);
const VALID_SPECIFIC_QUEUES = new Set<string>(['demo', 'fulfillment', 'referrals', 'payments', 'reconciliation', 'dlq']);
const VALID_STATUSES = new Set<string>([
  'waiting',
  'active',
  'completed',
  'failed',
  'delayed',
  'paused',
  'all',
]);

@ApiTags('Admin Queue Jobs')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/queues')
export class QueueJobsController {
  constructor(private readonly queueJobService: QueueJobService) {}

  @Get('jobs')
  @ApiOperation({ summary: 'List BullMQ jobs with queue/status filtering and pagination' })
  @ApiQuery({ name: 'queue', required: false, enum: ['demo', 'fulfillment', 'referrals', 'payments', 'reconciliation', 'dlq', 'all'] })
  @ApiQuery({ name: 'status', required: false, enum: ['waiting', 'active', 'completed', 'failed', 'delayed', 'paused', 'all'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Paginated job list with stats' })
  @ApiResponse({ status: 400, description: 'Invalid queue or status filter' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listJobs(
    @Query('queue') queue?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    if (queue && !VALID_QUEUES.has(queue)) {
      throw new BadRequestException(
        `Invalid queue "${queue}". Must be one of: ${[...VALID_QUEUES].join(', ')}`,
      );
    }
    if (status && !VALID_STATUSES.has(status)) {
      throw new BadRequestException(
        `Invalid status "${status}". Must be one of: ${[...VALID_STATUSES].join(', ')}`,
      );
    }

    const parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
    const parsedLimit = limit ? Math.min(100, Math.max(1, parseInt(limit, 10))) : 20;

    const queryDto: QueueJobsQuery = {
      queue: ((queue ?? 'all') as AdminQueueName | 'all'),
      status: ((status ?? 'all') as QueueJobStatus | 'all'),
      page: Number.isNaN(parsedPage) ? 1 : parsedPage,
      limit: Number.isNaN(parsedLimit) ? 20 : parsedLimit,
    };

    return this.queueJobService.listJobs(queryDto);
  }

  @Get('jobs/:queue/:jobId')
  @ApiOperation({ summary: 'Get detailed info for a specific job' })
  @ApiParam({ name: 'queue', enum: ['demo', 'fulfillment', 'referrals', 'payments', 'reconciliation', 'dlq'] })
  @ApiParam({ name: 'jobId', type: String })
  @ApiResponse({ status: 200, description: 'Job detail' })
  @ApiResponse({ status: 400, description: 'Invalid queue name' })
  @ApiResponse({ status: 404, description: 'Job not found' })
  async getJob(
    @Param('queue') queue: string,
    @Param('jobId') jobId: string,
  ) {
    if (!VALID_SPECIFIC_QUEUES.has(queue)) {
      throw new BadRequestException(
        `Invalid queue "${queue}". Must be one of: ${[...VALID_SPECIFIC_QUEUES].join(', ')}`,
      );
    }
    return this.queueJobService.getJob(queue as AdminQueueName, jobId);
  }

  @Post('jobs/:queue/:jobId/retry')
  @ApiOperation({ summary: 'Retry a failed job (only works for failed state)' })
  @ApiParam({ name: 'queue', enum: ['demo', 'fulfillment', 'referrals', 'payments', 'reconciliation', 'dlq'] })
  @ApiParam({ name: 'jobId', type: String })
  @ApiResponse({ status: 201, description: 'Job retried, returns updated job summary' })
  @ApiResponse({ status: 400, description: 'Job is not in failed state or invalid queue' })
  @ApiResponse({ status: 404, description: 'Job not found' })
  async retryJob(
    @Param('queue') queue: string,
    @Param('jobId') jobId: string,
  ) {
    if (!VALID_SPECIFIC_QUEUES.has(queue)) {
      throw new BadRequestException(
        `Invalid queue "${queue}". Must be one of: ${[...VALID_SPECIFIC_QUEUES].join(', ')}`,
      );
    }
    return this.queueJobService.retryFailedJob(queue as AdminQueueName, jobId);
  }
}

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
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
import { DlqService } from './dlq.service';
import { ReplayJobDto } from './dto/replay-job.dto';

const VALID_ORIGINAL_QUEUES = new Set(['fulfillment', 'referrals', 'payments', 'reconciliation']);

@ApiTags('Admin DLQ')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/queues/dlq')
export class AdminDlqController {
  constructor(private readonly dlqService: DlqService) {}

  @Get()
  @ApiOperation({ summary: 'List all DLQ captured failed jobs with filtering and pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'originalQueueName',
    required: false,
    enum: ['fulfillment', 'referrals', 'payments', 'reconciliation'],
  })
  @ApiQuery({ name: 'replayed', required: false, type: Boolean })
  @ApiQuery({ name: 'poison', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Paginated DLQ job list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listDlqJobs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('originalQueueName') originalQueueName?: string,
    @Query('replayed') replayed?: string,
    @Query('poison') poison?: string,
    @Query('search') search?: string,
  ) {
    if (originalQueueName && !VALID_ORIGINAL_QUEUES.has(originalQueueName)) {
      throw new BadRequestException(
        `Invalid originalQueueName "${originalQueueName}". Must be one of: ${[...VALID_ORIGINAL_QUEUES].join(', ')}`,
      );
    }

    const parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
    const parsedLimit = limit ? Math.min(100, Math.max(1, parseInt(limit, 10))) : 20;

    return this.dlqService.listDlqJobs({
      page: Number.isNaN(parsedPage) ? 1 : parsedPage,
      limit: Number.isNaN(parsedLimit) ? 20 : parsedLimit,
      originalQueueName: originalQueueName || undefined,
      replayed: replayed !== undefined ? replayed === 'true' : undefined,
      poison: poison !== undefined ? poison === 'true' : undefined,
      search: search || undefined,
    });
  }

  @Get(':jobId')
  @ApiOperation({ summary: 'Get full detail for a specific DLQ job' })
  @ApiParam({ name: 'jobId', type: String, description: 'DLQ job ID (format: dlq:{queue}:{originalJobId})' })
  @ApiResponse({ status: 200, description: 'DLQ job detail with stacktrace and original job data' })
  @ApiResponse({ status: 404, description: 'DLQ job not found' })
  async getDlqJob(@Param('jobId') jobId: string) {
    return this.dlqService.getDlqJob(jobId);
  }

  @Post(':jobId/replay')
  @ApiOperation({ summary: 'Replay a DLQ job — creates a new safe job in the original queue' })
  @ApiParam({ name: 'jobId', type: String })
  @ApiResponse({ status: 201, description: 'Replay job enqueued in original queue' })
  @ApiResponse({ status: 400, description: 'Unsupported queue, poison job, or replay debounce' })
  @ApiResponse({ status: 404, description: 'DLQ job not found' })
  async replayDlqJob(
    @Param('jobId') jobId: string,
    @Body() dto: ReplayJobDto,
    @Request() req: any,
  ) {
    const adminId: string | undefined =
      req.user?.id ?? req.user?.userId ?? req.user?.sub ?? undefined;
    return this.dlqService.replayDlqJob(jobId, dto, adminId);
  }
}

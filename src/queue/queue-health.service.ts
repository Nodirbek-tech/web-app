import {
  Injectable,
  Inject,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { QUEUE_NAMES, QUEUE_REDIS_TOKEN, QUEUE_DEMO_TOKEN } from './queue.constants';
import type { RedisConfig } from '../config/redis.config';

export interface QueueJobCounts {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
}

export interface QueueStatusEntry {
  name: string;
  status: 'healthy' | 'unhealthy';
  counts: QueueJobCounts;
}

export interface RedisStatusEntry {
  status: 'healthy' | 'unhealthy';
  host: string;
  port: number;
}

export interface QueueHealthResult {
  redis: RedisStatusEntry;
  queues: QueueStatusEntry[];
  timestamp: string;
}

const HEALTH_TIMEOUT_MS = 5_000;

@Injectable()
export class QueueHealthService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueHealthService.name);

  constructor(
    @Inject(QUEUE_REDIS_TOKEN)
    private readonly redisClient: Redis,
    @Inject(QUEUE_DEMO_TOKEN)
    private readonly demoQueue: Queue,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.redisClient.on('error', (err: Error) => {
      this.logger.debug(`Redis client error: ${err.message}`);
    });
    (this.demoQueue as any).on?.('error', (err: Error) => {
      this.logger.debug(`Demo queue error: ${err.message}`);
    });
  }

  async onModuleDestroy() {
    try {
      await this.demoQueue.close();
    } catch {
      // ignore on shutdown
    }
    try {
      await this.redisClient.quit();
    } catch {
      // ignore on shutdown
    }
  }

  async checkHealth(): Promise<QueueHealthResult> {
    const [redisStatus, queueStatus] = await Promise.all([
      this.checkRedis(),
      this.checkDemoQueue(),
    ]);

    return {
      redis: redisStatus,
      queues: [queueStatus],
      timestamp: new Date().toISOString(),
    };
  }

  private async checkRedis(): Promise<RedisStatusEntry> {
    const config = this.configService.get<RedisConfig>('redis')!;

    try {
      await Promise.race([
        this.redisClient.ping(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Redis ping timeout')), HEALTH_TIMEOUT_MS),
        ),
      ]);
      return { status: 'healthy', host: config.host, port: config.port };
    } catch (err) {
      this.logger.debug(`Redis health check failed: ${(err as Error).message}`);
      return { status: 'unhealthy', host: config.host, port: config.port };
    }
  }

  private async checkDemoQueue(): Promise<QueueStatusEntry> {
    const emptyCounts: QueueJobCounts = {
      waiting: 0,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
      paused: 0,
    };

    try {
      const raw = await Promise.race([
        this.demoQueue.getJobCounts(
          'waiting',
          'active',
          'completed',
          'failed',
          'delayed',
          'paused',
        ),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('Queue counts timeout')),
            HEALTH_TIMEOUT_MS,
          ),
        ),
      ]);

      return {
        name: QUEUE_NAMES.DEMO,
        status: 'healthy',
        counts: {
          waiting: (raw as Record<string, number>)['waiting'] ?? 0,
          active: (raw as Record<string, number>)['active'] ?? 0,
          completed: (raw as Record<string, number>)['completed'] ?? 0,
          failed: (raw as Record<string, number>)['failed'] ?? 0,
          delayed: (raw as Record<string, number>)['delayed'] ?? 0,
          paused: (raw as Record<string, number>)['paused'] ?? 0,
        },
      };
    } catch (err) {
      this.logger.debug(`Demo queue health check failed: ${(err as Error).message}`);
      return {
        name: QUEUE_NAMES.DEMO,
        status: 'unhealthy',
        counts: emptyCounts,
      };
    }
  }
}

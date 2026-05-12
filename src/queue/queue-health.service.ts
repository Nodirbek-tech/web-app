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
import {
  QUEUE_NAMES,
  QUEUE_REDIS_TOKEN,
  QUEUE_DEMO_TOKEN,
  QUEUE_FULFILLMENT_TOKEN,
  QUEUE_REFERRALS_TOKEN,
  QUEUE_PAYMENTS_TOKEN,
  QUEUE_RECONCILIATION_TOKEN,
  QUEUE_DLQ_TOKEN,
} from './queue.constants';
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
    @Inject(QUEUE_FULFILLMENT_TOKEN)
    private readonly fulfillmentQueue: Queue,
    @Inject(QUEUE_REFERRALS_TOKEN)
    private readonly referralQueue: Queue,
    @Inject(QUEUE_PAYMENTS_TOKEN)
    private readonly paymentsQueue: Queue,
    @Inject(QUEUE_RECONCILIATION_TOKEN)
    private readonly reconciliationQueue: Queue,
    @Inject(QUEUE_DLQ_TOKEN)
    private readonly dlqQueue: Queue,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.redisClient.on('error', (err: Error) => {
      this.logger.debug(`Redis client error: ${err.message}`);
    });
    (this.demoQueue as any).on?.('error', (err: Error) => {
      this.logger.debug(`Demo queue error: ${err.message}`);
    });
    (this.fulfillmentQueue as any).on?.('error', (err: Error) => {
      this.logger.debug(`Fulfillment queue error: ${err.message}`);
    });
    (this.referralQueue as any).on?.('error', (err: Error) => {
      this.logger.debug(`Referral queue error: ${err.message}`);
    });
    (this.paymentsQueue as any).on?.('error', (err: Error) => {
      this.logger.debug(`Payments queue error: ${err.message}`);
    });
    (this.reconciliationQueue as any).on?.('error', (err: Error) => {
      this.logger.debug(`Reconciliation queue error: ${err.message}`);
    });
    (this.dlqQueue as any).on?.('error', (err: Error) => {
      this.logger.debug(`DLQ queue error: ${err.message}`);
    });
  }

  async onModuleDestroy() {
    try { await this.demoQueue.close(); } catch { /* ignore */ }
    try { await this.fulfillmentQueue.close(); } catch { /* ignore */ }
    try { await this.referralQueue.close(); } catch { /* ignore */ }
    try { await this.paymentsQueue.close(); } catch { /* ignore */ }
    try { await this.reconciliationQueue.close(); } catch { /* ignore */ }
    try { await this.dlqQueue.close(); } catch { /* ignore */ }
    try { await this.redisClient.quit(); } catch { /* ignore */ }
  }

  async checkHealth(): Promise<QueueHealthResult> {
    const [
      redisStatus,
      demoStatus,
      fulfillmentStatus,
      referralStatus,
      paymentsStatus,
      reconciliationStatus,
      dlqStatus,
    ] = await Promise.all([
      this.checkRedis(),
      this.checkQueue(QUEUE_NAMES.DEMO, this.demoQueue),
      this.checkQueue(QUEUE_NAMES.FULFILLMENT, this.fulfillmentQueue),
      this.checkQueue(QUEUE_NAMES.REFERRAL, this.referralQueue),
      this.checkQueue(QUEUE_NAMES.PAYMENT, this.paymentsQueue),
      this.checkQueue(QUEUE_NAMES.RECONCILIATION, this.reconciliationQueue),
      this.checkQueue(QUEUE_NAMES.DLQ, this.dlqQueue),
    ]);

    return {
      redis: redisStatus,
      queues: [
        demoStatus,
        fulfillmentStatus,
        referralStatus,
        paymentsStatus,
        reconciliationStatus,
        dlqStatus,
      ],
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

  private async checkQueue(name: string, queue: Queue): Promise<QueueStatusEntry> {
    const emptyCounts: QueueJobCounts = {
      waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0,
    };

    try {
      const raw = await Promise.race([
        queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed', 'paused'),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Queue counts timeout')), HEALTH_TIMEOUT_MS),
        ),
      ]);

      const r = raw as Record<string, number>;
      return {
        name,
        status: 'healthy',
        counts: {
          waiting: r['waiting'] ?? 0,
          active: r['active'] ?? 0,
          completed: r['completed'] ?? 0,
          failed: r['failed'] ?? 0,
          delayed: r['delayed'] ?? 0,
          paused: r['paused'] ?? 0,
        },
      };
    } catch (err) {
      this.logger.debug(`Queue "${name}" health check failed: ${(err as Error).message}`);
      return { name, status: 'unhealthy', counts: emptyCounts };
    }
  }
}

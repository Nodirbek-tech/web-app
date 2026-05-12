import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import {
  QUEUE_REDIS_TOKEN,
  QUEUE_DEMO_TOKEN,
  QUEUE_FULFILLMENT_TOKEN,
  QUEUE_REFERRALS_TOKEN,
  QUEUE_PAYMENTS_TOKEN,
  QUEUE_RECONCILIATION_TOKEN,
  QUEUE_DLQ_TOKEN,
  QUEUE_NAMES,
} from './queue.constants';
import { QueueHealthService } from './queue-health.service';
import { QueueHealthController } from './queue-health.controller';
import { QueueJobService } from './queue-job.service';
import { QueueJobsController } from './queue-jobs.controller';
import { FulfillmentQueueProducer } from './producers/fulfillment-queue.producer';
import { ReferralQueueProducer } from './producers/referral-queue.producer';
import { PaymentQueueProducer } from './producers/payment-queue.producer';
import { ReconciliationQueueProducer } from './producers/reconciliation-queue.producer';
import { ReferralWorker } from './workers/referral.worker';
import { DlqWorker } from './workers/dlq.worker';
import { DlqService } from './dlq.service';
import { AdminDlqController } from './admin-dlq.controller';
import { ReferralsModule } from '../referrals/referrals.module';
import type { RedisConfig } from '../config/redis.config';

function makeBullMQConnection(cfg: RedisConfig) {
  return {
    host: cfg.host,
    port: cfg.port,
    ...(cfg.password ? { password: cfg.password } : {}),
    db: cfg.db,
    ...(cfg.tls ? { tls: {} } : {}),
    lazyConnect: true,
    enableReadyCheck: false,
    maxRetriesPerRequest: null,
  };
}

@Module({
  imports: [ReferralsModule],
  controllers: [QueueHealthController, QueueJobsController, AdminDlqController],
  providers: [
    {
      provide: QUEUE_REDIS_TOKEN,
      useFactory: (configService: ConfigService) => {
        const cfg = configService.get<RedisConfig>('redis')!;
        const client = new Redis({
          host: cfg.host,
          port: cfg.port,
          ...(cfg.password ? { password: cfg.password } : {}),
          db: cfg.db,
          ...(cfg.tls ? { tls: {} } : {}),
          lazyConnect: true,
          enableReadyCheck: false,
          maxRetriesPerRequest: 1,
        });
        client.on('error', () => {});
        return client;
      },
      inject: [ConfigService],
    },
    {
      provide: QUEUE_DEMO_TOKEN,
      useFactory: (configService: ConfigService) => {
        const cfg = configService.get<RedisConfig>('redis')!;
        const queue = new Queue(QUEUE_NAMES.DEMO, {
          connection: makeBullMQConnection(cfg),
        });
        (queue as any).on?.('error', () => {});
        return queue;
      },
      inject: [ConfigService],
    },
    {
      provide: QUEUE_FULFILLMENT_TOKEN,
      useFactory: (configService: ConfigService) => {
        const cfg = configService.get<RedisConfig>('redis')!;
        const queue = new Queue(QUEUE_NAMES.FULFILLMENT, {
          connection: makeBullMQConnection(cfg),
        });
        (queue as any).on?.('error', () => {});
        return queue;
      },
      inject: [ConfigService],
    },
    {
      provide: QUEUE_REFERRALS_TOKEN,
      useFactory: (configService: ConfigService) => {
        const cfg = configService.get<RedisConfig>('redis')!;
        const queue = new Queue(QUEUE_NAMES.REFERRAL, {
          connection: makeBullMQConnection(cfg),
        });
        (queue as any).on?.('error', () => {});
        return queue;
      },
      inject: [ConfigService],
    },
    {
      provide: QUEUE_PAYMENTS_TOKEN,
      useFactory: (configService: ConfigService) => {
        const cfg = configService.get<RedisConfig>('redis')!;
        const queue = new Queue(QUEUE_NAMES.PAYMENT, {
          connection: makeBullMQConnection(cfg),
        });
        (queue as any).on?.('error', () => {});
        return queue;
      },
      inject: [ConfigService],
    },
    {
      provide: QUEUE_RECONCILIATION_TOKEN,
      useFactory: (configService: ConfigService) => {
        const cfg = configService.get<RedisConfig>('redis')!;
        const queue = new Queue(QUEUE_NAMES.RECONCILIATION, {
          connection: makeBullMQConnection(cfg),
        });
        (queue as any).on?.('error', () => {});
        return queue;
      },
      inject: [ConfigService],
    },
    {
      provide: QUEUE_DLQ_TOKEN,
      useFactory: (configService: ConfigService) => {
        const cfg = configService.get<RedisConfig>('redis')!;
        const queue = new Queue(QUEUE_NAMES.DLQ, {
          connection: makeBullMQConnection(cfg),
        });
        (queue as any).on?.('error', () => {});
        return queue;
      },
      inject: [ConfigService],
    },
    QueueHealthService,
    QueueJobService,
    FulfillmentQueueProducer,
    ReferralQueueProducer,
    PaymentQueueProducer,
    ReconciliationQueueProducer,
    ReferralWorker,
    DlqService,
    DlqWorker,
    // PaymentWorker and ReconciliationWorker are registered in PaymentsModule
    // to avoid: PaymentsModule → QueueModule → PaymentsModule (circular)
  ],
  exports: [
    QueueHealthService,
    FulfillmentQueueProducer,
    ReferralQueueProducer,
    PaymentQueueProducer,
    ReconciliationQueueProducer,
    QUEUE_PAYMENTS_TOKEN,
    QUEUE_RECONCILIATION_TOKEN,
    DlqService,
  ],
})
export class QueueModule {}

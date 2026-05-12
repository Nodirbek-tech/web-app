import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { QUEUE_REDIS_TOKEN, QUEUE_DEMO_TOKEN, QUEUE_NAMES } from './queue.constants';
import { QueueHealthService } from './queue-health.service';
import { QueueHealthController } from './queue-health.controller';
import type { RedisConfig } from '../config/redis.config';

@Module({
  controllers: [QueueHealthController],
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
        // Prevent unhandled error events before service attaches its listener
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
          connection: {
            host: cfg.host,
            port: cfg.port,
            ...(cfg.password ? { password: cfg.password } : {}),
            db: cfg.db,
            ...(cfg.tls ? { tls: {} } : {}),
            lazyConnect: true,
            enableReadyCheck: false,
            maxRetriesPerRequest: null,
          },
        });
        // Prevent unhandled error events before service attaches its listener
        (queue as any).on?.('error', () => {});
        return queue;
      },
      inject: [ConfigService],
    },
    QueueHealthService,
  ],
  exports: [QueueHealthService],
})
export class QueueModule {}

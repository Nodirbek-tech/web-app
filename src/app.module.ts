import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';

import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import telegramConfig from './config/telegram.config';
import paymentConfig from './config/payment.config';
import redisConfig from './config/redis.config';
import { validateConfig } from './config/validation.config';

import { PrismaModule } from './database/prisma.module';
import { LoggerModule } from './logger/logger.module';
import { AuthModule } from './auth/auth.module';
import { AdminModule } from './admin/admin.module';
import { UsersModule } from './users/users.module';
import { HealthModule } from './health/health.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { AdminOrdersModule } from './admin/orders/admin-orders.module';
import { PaymentsModule } from './payments/payments.module';
import { FulfillmentModule } from './fulfillment/fulfillment.module';
import { TelegramModule } from './telegram/telegram.module';
import { RealtimeModule } from './realtime/realtime.module';
import { ReferralsModule } from './referrals/referrals.module';
import { TelegramDeliveryModule } from './telegram-delivery/telegram-delivery.module';
import { QueueModule } from './queue/queue.module';
import { InventoryModule } from './inventory/inventory.module';
import { DeliveryModule } from './delivery/delivery.module';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { THROTTLE_LIMIT, THROTTLE_TTL } from './common/constants/app.constants';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, jwtConfig, telegramConfig, paymentConfig, redisConfig],
      validate: validateConfig,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRoot([
      {
        ttl: THROTTLE_TTL,
        limit: THROTTLE_LIMIT,
      },
    ]),
    PinoLoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV !== 'production'
            ? {
                target: 'pino-pretty',
                options: {
                  colorize: true,
                  translateTime: 'SYS:standard',
                  ignore: 'pid,hostname',
                  singleLine: false,
                },
              }
            : undefined,
        customProps: (req: any) => ({
          requestId: req.headers['x-request-id'],
        }),
        serializers: {
          req(req) {
            return {
              id: req.id,
              method: req.method,
              url: req.url,
              remoteAddress: req.remoteAddress,
            };
          },
        },
      },
    }),
    PrismaModule,
    LoggerModule,
    AuthModule,
    AdminModule,
    UsersModule,
    HealthModule,
    ProductsModule,
    OrdersModule,
    AdminOrdersModule,
    PaymentsModule,
    TelegramModule,
    FulfillmentModule,
    RealtimeModule,
    ReferralsModule,
    TelegramDeliveryModule,
    QueueModule,
    InventoryModule,
    DeliveryModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { PrismaModule } from '../database/prisma.module';
import { RealtimeEventBusService } from './realtime-event-bus.service';
import { RealtimeConnectionRegistry } from './realtime-connection.registry';
import { RealtimeAuthService } from './realtime-auth.service';
import { RealtimeService } from './realtime.service';
import { AdminRealtimeController, RealtimeController } from './realtime.controller';

@Global()
@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cs: ConfigService) => ({
        secret: cs.get<string>('jwt.secret'),
        signOptions: { expiresIn: cs.get<string>('jwt.expiresIn', '7d') },
      }),
    }),
  ],
  controllers: [RealtimeController, AdminRealtimeController],
  providers: [
    RealtimeEventBusService,
    RealtimeConnectionRegistry,
    RealtimeAuthService,
    RealtimeService,
  ],
  exports: [RealtimeService, RealtimeEventBusService],
})
export class RealtimeModule {}

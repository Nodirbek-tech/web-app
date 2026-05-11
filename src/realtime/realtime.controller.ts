import {
  Controller,
  Get,
  MessageEvent,
  Param,
  Query,
  Req,
  Sse,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { interval, merge, Observable, Subject } from 'rxjs';
import { filter, finalize, map, takeUntil } from 'rxjs/operators';
import { randomUUID } from 'crypto';

import { Public } from '../common/decorators/public.decorator';
import { RawResponse } from '../common/decorators/raw-response.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard, Roles } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { PrismaService } from '../database/prisma.service';

import { RealtimeAuthService } from './realtime-auth.service';
import { RealtimeConnectionRegistry } from './realtime-connection.registry';
import { RealtimeEventBusService } from './realtime-event-bus.service';
import { RealtimeEvent, RealtimeEventType } from './realtime.types';

const HEARTBEAT_INTERVAL_MS = Number(process.env.REALTIME_HEARTBEAT_INTERVAL_MS) || 25_000;

function toSseMessage(event: RealtimeEvent): MessageEvent {
  return {
    id: event.id,
    type: event.type,
    data: JSON.stringify(event),
  };
}

function heartbeatMessage(): MessageEvent {
  return {
    id: randomUUID(),
    type: RealtimeEventType.HEARTBEAT,
    data: JSON.stringify({ type: RealtimeEventType.HEARTBEAT, createdAt: new Date().toISOString() }),
  };
}

// ─── User Order Stream ────────────────────────────────────────────────────────

@ApiTags('Realtime')
@Controller('realtime')
export class RealtimeController {
  constructor(
    private readonly bus: RealtimeEventBusService,
    private readonly registry: RealtimeConnectionRegistry,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @RawResponse()
  @Sse('orders/:orderNumber')
  @ApiOperation({ summary: 'Subscribe to live order status updates (Mini App)' })
  @ApiParam({ name: 'orderNumber', description: 'Order number returned from POST /orders' })
  subscribeToOrder(
    @Param('orderNumber') orderNumber: string,
    @Req() req: Request,
  ): Observable<MessageEvent> {
    const destroy$ = new Subject<void>();

    // Validate order exists (fire-and-forget; don't block stream creation)
    this.prisma.order.findUnique({ where: { orderNumber }, select: { id: true } }).then((o) => {
      if (!o) destroy$.next(); // close stream if order doesn't exist
    });

    req.on('close', () => destroy$.next());

    this.registry.addUser();

    const events$ = this.bus.events$.pipe(
      filter(
        (e) =>
          (e.scope === 'USER' || e.scope === 'BOTH') &&
          e.orderNumber === orderNumber,
      ),
      map(toSseMessage),
    );

    const heartbeat$ = interval(HEARTBEAT_INTERVAL_MS).pipe(map(heartbeatMessage));

    return merge(events$, heartbeat$).pipe(
      takeUntil(destroy$),
      finalize(() => this.registry.removeUser()),
    );
  }
}

// ─── Admin Stream ─────────────────────────────────────────────────────────────

@ApiTags('Admin - Realtime')
@Controller('admin/realtime')
export class AdminRealtimeController {
  constructor(
    private readonly bus: RealtimeEventBusService,
    private readonly registry: RealtimeConnectionRegistry,
    private readonly realtimeAuth: RealtimeAuthService,
  ) {}

  @Public()
  @RawResponse()
  @Sse('events')
  @ApiOperation({ summary: 'Admin realtime event stream (JWT via ?token= query param)' })
  @ApiQuery({ name: 'token', description: 'Admin JWT access token', required: true })
  subscribeToAdmin(
    @Query('token') token: string,
    @Req() req: Request,
  ): Observable<MessageEvent> {
    // Validate synchronously before building the observable
    if (!token) {
      throw new UnauthorizedException('Token is required');
    }
    try {
      this.realtimeAuth.validateAdminTokenSync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    const destroy$ = new Subject<void>();
    req.on('close', () => destroy$.next());

    this.registry.addAdmin();

    const events$ = this.bus.events$.pipe(
      filter((e) => e.scope === 'ADMIN' || e.scope === 'BOTH'),
      map(toSseMessage),
    );

    const heartbeat$ = interval(HEARTBEAT_INTERVAL_MS).pipe(map(heartbeatMessage));

    return merge(events$, heartbeat$).pipe(
      takeUntil(destroy$),
      finalize(() => this.registry.removeAdmin()),
    );
  }
}

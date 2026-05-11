import { Injectable } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';
import { RealtimeEvent } from './realtime.types';

@Injectable()
export class RealtimeEventBusService {
  private readonly bus$ = new Subject<RealtimeEvent>();

  readonly events$: Observable<RealtimeEvent> = this.bus$.asObservable();

  emit(event: RealtimeEvent): void {
    this.bus$.next(event);
  }
}

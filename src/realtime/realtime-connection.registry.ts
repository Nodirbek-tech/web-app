import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

@Injectable()
export class RealtimeConnectionRegistry implements OnModuleDestroy {
  private readonly logger = new Logger(RealtimeConnectionRegistry.name);
  private userConnections = 0;
  private adminConnections = 0;

  addUser(): void {
    this.userConnections++;
    this.logger.debug(`User SSE connected. Active user streams: ${this.userConnections}`);
  }

  removeUser(): void {
    this.userConnections = Math.max(0, this.userConnections - 1);
    this.logger.debug(`User SSE disconnected. Active user streams: ${this.userConnections}`);
  }

  addAdmin(): void {
    this.adminConnections++;
    this.logger.debug(`Admin SSE connected. Active admin streams: ${this.adminConnections}`);
  }

  removeAdmin(): void {
    this.adminConnections = Math.max(0, this.adminConnections - 1);
    this.logger.debug(`Admin SSE disconnected. Active admin streams: ${this.adminConnections}`);
  }

  getStats(): { userConnections: number; adminConnections: number } {
    return { userConnections: this.userConnections, adminConnections: this.adminConnections };
  }

  onModuleDestroy(): void {
    this.logger.log('RealtimeConnectionRegistry destroyed');
  }
}

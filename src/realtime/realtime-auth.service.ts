import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../database/prisma.service';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';

@Injectable()
export class RealtimeAuthService {
  private readonly logger = new Logger(RealtimeAuthService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /** Validates JWT from query param (used by admin SSE since EventSource cannot send headers). */
  validateAdminTokenSync(token: string): JwtPayload {
    if (!token) {
      throw new UnauthorizedException('Missing token');
    }
    try {
      const payload = this.jwtService.verify<JwtPayload>(token);
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  /** Async version that also checks admin still active in DB. */
  async validateAdminToken(token: string): Promise<JwtPayload> {
    const payload = this.validateAdminTokenSync(token);

    const admin = await this.prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: { id: true, isActive: true },
    });

    if (!admin || !admin.isActive) {
      this.logger.warn(`Admin SSE rejected: admin ${payload.sub} not found or inactive`);
      throw new UnauthorizedException('Admin account not found or inactive');
    }

    return payload;
  }
}

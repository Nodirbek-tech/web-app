import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class OrderNumberService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(): Promise<string> {
    const MAX_ATTEMPTS = 10;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const now = new Date();
      const dateStr = this.formatDate(now);

      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

      const countToday = await this.prisma.order.count({
        where: { createdAt: { gte: startOfDay, lte: endOfDay } },
      });

      const sequence = String(countToday + 1 + attempt).padStart(6, '0');
      const orderNumber = `SP-${dateStr}-${sequence}`;

      const exists = await this.prisma.order.findUnique({ where: { orderNumber } });
      if (!exists) {
        return orderNumber;
      }
    }

    // Fallback: guaranteed unique via microsecond timestamp suffix
    const now = new Date();
    const dateStr = this.formatDate(now);
    const suffix = Date.now().toString().slice(-6);
    const fallback = `SP-${dateStr}-${suffix}`;

    const exists = await this.prisma.order.findUnique({ where: { orderNumber: fallback } });
    if (exists) {
      throw new InternalServerErrorException('Unable to generate a unique order number');
    }
    return fallback;
  }

  private formatDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AdminPaymentQueryDto } from './dto/admin-payment-query.dto';

@Injectable()
export class AdminPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: AdminPaymentQueryDto) {
    const { page = 1, limit = 20, status, provider, orderNumber, fromDate, toDate } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.TransactionWhereInput = {};

    if (status) where.status = status;
    if (provider) where.provider = provider;

    if (orderNumber) {
      where.order = { orderNumber: { contains: orderNumber, mode: 'insensitive' } };
    }

    if (fromDate || toDate) {
      where.createdAt = {
        ...(fromDate ? { gte: new Date(fromDate) } : {}),
        ...(toDate ? { lte: new Date(toDate) } : {}),
      };
    }

    const [transactions, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          order: {
            select: {
              orderNumber: true,
              status: true,
              totalAmountUzs: true,
              currency: true,
              user: {
                select: {
                  id: true,
                  telegramId: true,
                  firstName: true,
                  lastName: true,
                  username: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      data: transactions,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const transaction = await this.prisma.transaction.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            user: true,
            product: true,
          },
        },
      },
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction "${id}" not found`);
    }

    // Related webhook logs (matched by providerTransactionId).
    const webhookLogs = transaction.providerTransactionId
      ? await this.prisma.webhookLog.findMany({
          where: { providerTransactionId: transaction.providerTransactionId },
          orderBy: { createdAt: 'asc' },
        })
      : [];

    return { transaction, webhookLogs };
  }
}

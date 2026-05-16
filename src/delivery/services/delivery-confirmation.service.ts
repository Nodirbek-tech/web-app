import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  DeliveryConfirmationStatus,
  DeliveryReconciliationStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateDeliveryConfirmationInput } from '../dto/create-delivery-confirmation.dto';
import { ConfirmationQueryDto } from '../dto/confirmation-query.dto';

@Injectable()
export class DeliveryConfirmationService {
  private readonly logger = new Logger(DeliveryConfirmationService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createPendingConfirmation(input: CreateDeliveryConfirmationInput) {
    const sanitized = input.providerResponse
      ? this.sanitizeProviderResponse(input.providerResponse)
      : undefined;

    const confirmation = await this.prisma.deliveryConfirmation.create({
      data: {
        orderId: input.orderId,
        fulfillmentLogId: input.fulfillmentLogId ?? null,
        providerAccountId: input.providerAccountId ?? null,
        providerType: input.providerType,
        quantity: input.quantity,
        productType: input.productType,
        providerReferenceId: input.providerReferenceId ?? null,
        externalDeliveryId: input.externalDeliveryId ?? null,
        providerResponse: sanitized ? (sanitized as Prisma.InputJsonValue) : Prisma.JsonNull,
        reconciliationNotes: input.notes ?? null,
        status: DeliveryConfirmationStatus.PENDING,
        reconciliationStatus: DeliveryReconciliationStatus.PENDING,
      },
    });

    this.logger.log(
      `DeliveryConfirmation created: id=${confirmation.id} orderId=${input.orderId} provider=${input.providerType}`,
    );
    return confirmation;
  }

  async markConfirmed(
    id: string,
    providerReferenceId?: string,
    providerResponse?: Record<string, unknown>,
  ) {
    const sanitized = providerResponse
      ? this.sanitizeProviderResponse(providerResponse)
      : undefined;

    const updated = await this.prisma.deliveryConfirmation.update({
      where: { id },
      data: {
        status: DeliveryConfirmationStatus.CONFIRMED,
        reconciliationStatus: DeliveryReconciliationStatus.RECONCILED,
        providerReferenceId: providerReferenceId ?? undefined,
        providerResponse: sanitized ? (sanitized as Prisma.InputJsonValue) : undefined,
        normalizedResponse: this.buildNormalizedResponse(
          DeliveryConfirmationStatus.CONFIRMED,
          providerReferenceId,
        ) as Prisma.InputJsonValue,
        confirmedAt: new Date(),
        reconciledAt: new Date(),
      },
    });

    this.logger.log(`DeliveryConfirmation CONFIRMED: id=${id}`);
    return updated;
  }

  async markFailed(
    id: string,
    errorInfo?: { code?: string; message?: string },
    retryable = false,
  ) {
    const updated = await this.prisma.deliveryConfirmation.update({
      where: { id },
      data: {
        status: DeliveryConfirmationStatus.FAILED,
        reconciliationStatus: DeliveryReconciliationStatus.FAILED,
        retryable,
        normalizedResponse: this.buildNormalizedResponse(
          DeliveryConfirmationStatus.FAILED,
          undefined,
          errorInfo,
        ) as Prisma.InputJsonValue,
        confirmedAt: new Date(),
        reconciledAt: new Date(),
      },
    });

    this.logger.warn(`DeliveryConfirmation FAILED: id=${id} retryable=${retryable}`);
    return updated;
  }

  async markPartial(id: string, notes?: string) {
    const updated = await this.prisma.deliveryConfirmation.update({
      where: { id },
      data: {
        status: DeliveryConfirmationStatus.PARTIAL,
        reconciliationStatus: DeliveryReconciliationStatus.MISMATCH,
        reconciliationNotes: notes ?? null,
        normalizedResponse: this.buildNormalizedResponse(DeliveryConfirmationStatus.PARTIAL) as Prisma.InputJsonValue,
        confirmedAt: new Date(),
      },
    });

    this.logger.warn(`DeliveryConfirmation PARTIAL: id=${id}`);
    return updated;
  }

  async markUnknown(id: string, notes?: string) {
    const updated = await this.prisma.deliveryConfirmation.update({
      where: { id },
      data: {
        status: DeliveryConfirmationStatus.UNKNOWN,
        reconciliationStatus: DeliveryReconciliationStatus.PENDING,
        reconciliationNotes: notes ?? null,
        normalizedResponse: this.buildNormalizedResponse(DeliveryConfirmationStatus.UNKNOWN) as Prisma.InputJsonValue,
        confirmedAt: new Date(),
      },
    });

    this.logger.warn(`DeliveryConfirmation UNKNOWN: id=${id}`);
    return updated;
  }

  async reconcileConfirmation(
    id: string,
    reconciliationStatus: DeliveryReconciliationStatus,
    notes?: string,
  ) {
    const confirmation = await this.prisma.deliveryConfirmation.findUnique({ where: { id } });
    if (!confirmation) {
      throw new NotFoundException(`DeliveryConfirmation not found: ${id}`);
    }

    const updated = await this.prisma.deliveryConfirmation.update({
      where: { id },
      data: {
        reconciliationStatus,
        reconciliationNotes: notes ?? confirmation.reconciliationNotes,
        reconciledAt: new Date(),
      },
    });

    this.logger.log(
      `DeliveryConfirmation reconciled: id=${id} reconciliationStatus=${reconciliationStatus}`,
    );

    if (reconciliationStatus === DeliveryReconciliationStatus.MISMATCH) {
      this.logger.warn(`DeliveryConfirmation MISMATCH detected: id=${id} notes=${notes}`);
    }

    return updated;
  }

  async listConfirmations(query: ConfirmationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.reconciliationStatus) where.reconciliationStatus = query.reconciliationStatus;
    if (query.providerType) where.providerType = query.providerType;
    if (query.providerAccountId) where.providerAccountId = query.providerAccountId;
    if (query.orderId) where.orderId = query.orderId;

    const [items, total] = await Promise.all([
      this.prisma.deliveryConfirmation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          order: { select: { id: true, orderNumber: true, status: true } },
          providerAccount: { select: { id: true, displayName: true, providerType: true } },
        },
      }),
      this.prisma.deliveryConfirmation.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getConfirmationById(id: string) {
    const confirmation = await this.prisma.deliveryConfirmation.findUnique({
      where: { id },
      include: {
        order: { select: { id: true, orderNumber: true, status: true } },
        fulfillmentLog: { select: { id: true, status: true, provider: true, attemptNumber: true } },
        providerAccount: { select: { id: true, displayName: true, providerType: true, status: true } },
      },
    });

    if (!confirmation) {
      throw new NotFoundException(`DeliveryConfirmation not found: ${id}`);
    }
    return confirmation;
  }

  async getConfirmationByOrderId(orderId: string) {
    return this.prisma.deliveryConfirmation.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
      include: {
        order: { select: { id: true, orderNumber: true, status: true } },
        fulfillmentLog: { select: { id: true, status: true, provider: true } },
        providerAccount: { select: { id: true, displayName: true, providerType: true } },
      },
    });
  }

  async getSummary() {
    const [
      byStatus,
      byReconciliationStatus,
      pending,
      mismatches,
      failed,
      latest,
    ] = await Promise.all([
      this.prisma.deliveryConfirmation.groupBy({ by: ['status'], _count: { id: true } }),
      this.prisma.deliveryConfirmation.groupBy({
        by: ['reconciliationStatus'],
        _count: { id: true },
      }),
      this.prisma.deliveryConfirmation.count({
        where: { status: DeliveryConfirmationStatus.PENDING },
      }),
      this.prisma.deliveryConfirmation.count({
        where: { reconciliationStatus: DeliveryReconciliationStatus.MISMATCH },
      }),
      this.prisma.deliveryConfirmation.count({
        where: { status: DeliveryConfirmationStatus.FAILED },
      }),
      this.prisma.deliveryConfirmation.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderId: true,
          providerType: true,
          status: true,
          reconciliationStatus: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      countsByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count.id])),
      countsByReconciliationStatus: Object.fromEntries(
        byReconciliationStatus.map((r) => [r.reconciliationStatus, r._count.id]),
      ),
      pendingConfirmations: pending,
      mismatches,
      failedConfirmations: failed,
      latestConfirmations: latest,
    };
  }

  async getDiagnostics() {
    const [
      orphanNoProviderRef,
      unknownStatus,
      partialStatus,
      retryableConfirmations,
      mismatches,
    ] = await Promise.all([
      this.prisma.deliveryConfirmation.findMany({
        where: {
          providerReferenceId: null,
          status: DeliveryConfirmationStatus.CONFIRMED,
        },
        select: { id: true, orderId: true, providerType: true, status: true, createdAt: true },
        take: 50,
      }),
      this.prisma.deliveryConfirmation.findMany({
        where: { status: DeliveryConfirmationStatus.UNKNOWN },
        select: { id: true, orderId: true, providerType: true, reconciliationStatus: true, createdAt: true },
        take: 50,
      }),
      this.prisma.deliveryConfirmation.findMany({
        where: { status: DeliveryConfirmationStatus.PARTIAL },
        select: { id: true, orderId: true, providerType: true, reconciliationStatus: true, createdAt: true },
        take: 50,
      }),
      this.prisma.deliveryConfirmation.findMany({
        where: { retryable: true, status: DeliveryConfirmationStatus.FAILED },
        select: { id: true, orderId: true, providerType: true, createdAt: true },
        take: 50,
      }),
      this.prisma.deliveryConfirmation.findMany({
        where: { reconciliationStatus: DeliveryReconciliationStatus.MISMATCH },
        select: {
          id: true,
          orderId: true,
          providerType: true,
          status: true,
          reconciliationNotes: true,
          createdAt: true,
        },
        take: 50,
      }),
    ]);

    if (orphanNoProviderRef.length > 0) {
      this.logger.warn(
        `Diagnostics: ${orphanNoProviderRef.length} CONFIRMED confirmations missing providerReferenceId`,
      );
    }

    return {
      orphanConfirmedMissingProviderRef: {
        count: orphanNoProviderRef.length,
        items: orphanNoProviderRef,
      },
      unknownStatusConfirmations: {
        count: unknownStatus.length,
        items: unknownStatus,
      },
      partialStatusConfirmations: {
        count: partialStatus.length,
        items: partialStatus,
      },
      retryableFailedConfirmations: {
        count: retryableConfirmations.length,
        items: retryableConfirmations,
      },
      mismatchConfirmations: {
        count: mismatches.length,
        items: mismatches,
      },
    };
  }

  private sanitizeProviderResponse(
    response: Record<string, unknown>,
  ): Record<string, unknown> {
    const BLOCKED_KEYS = [
      'session',
      'sessionString',
      'token',
      'secret',
      'password',
      'auth',
      'apiKey',
      'api_key',
      'privateKey',
      'private_key',
    ];
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(response)) {
      if (BLOCKED_KEYS.some((blocked) => key.toLowerCase().includes(blocked.toLowerCase()))) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }

  private buildNormalizedResponse(
    status: DeliveryConfirmationStatus,
    providerReferenceId?: string,
    errorInfo?: { code?: string; message?: string },
  ): Record<string, unknown> {
    return {
      normalizedStatus: status,
      providerReferenceId: providerReferenceId ?? null,
      errorCode: errorInfo?.code ?? null,
      errorMessage: errorInfo?.message ?? null,
      normalizedAt: new Date().toISOString(),
    };
  }
}

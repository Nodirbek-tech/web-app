import { Module } from '@nestjs/common';
import { FulfillmentModule } from '../fulfillment/fulfillment.module';
import { QueueModule } from '../queue/queue.module';
import { PaymentAuditService } from './audit/payment-audit.service';
import { AdminPaymentsController } from './admin/admin-payments.controller';
import { AdminPaymentsService } from './admin/admin-payments.service';
import { AdminPaymentProvidersController } from './admin/admin-payment-providers.controller';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { MockPaymentProvider } from './providers/mock.provider';
import { PaymentProviderFactory } from './providers/payment-provider.factory';
import { PaymeProvider } from './providers/payme/payme.provider';
import { PaymeSignatureService } from './providers/payme/payme-signature.service';
import { PaymeErrorMapper } from './providers/payme/payme-error.mapper';
import { ClickProvider } from './providers/click/click.provider';
import { ClickSignatureService } from './providers/click/click-signature.service';
import { ClickErrorMapper } from './providers/click/click-error.mapper';
import { TransactionsService } from './transactions/transactions.service';
import { WebhookIdempotencyService } from './webhooks/webhook-idempotency.service';
import { WebhookService } from './webhooks/webhook.service';
import { WebhookVerificationService } from './webhooks/webhook-verification.service';
import { PaymentSecurityService } from './services/payment-security.service';
import { PaymentIdempotencyService } from './services/payment-idempotency.service';
import { PaymentWebhookService } from './services/payment-webhook.service';
import { PaymentProviderHealthService } from './services/payment-provider-health.service';
import { PaymentReconciliationService } from './services/payment-reconciliation.service';
import { PaymentExpirationService } from './services/payment-expiration.service';
import { PaymentWorker } from '../queue/workers/payment.worker';
import { ReconciliationWorker } from '../queue/workers/reconciliation.worker';

@Module({
  imports: [FulfillmentModule, QueueModule],
  controllers: [PaymentsController, AdminPaymentsController, AdminPaymentProvidersController],
  providers: [
    // Core
    PaymentsService,
    TransactionsService,
    PaymentAuditService,
    // Mock provider
    MockPaymentProvider,
    // Payme provider
    PaymeSignatureService,
    PaymeErrorMapper,
    PaymeProvider,
    // Click provider
    ClickSignatureService,
    ClickErrorMapper,
    ClickProvider,
    // Factory
    PaymentProviderFactory,
    // Legacy webhook (mock)
    WebhookService,
    WebhookVerificationService,
    WebhookIdempotencyService,
    // New payment services
    PaymentSecurityService,
    PaymentIdempotencyService,
    PaymentWebhookService,
    PaymentProviderHealthService,
    PaymentReconciliationService,
    PaymentExpirationService,
    // Admin
    AdminPaymentsService,
    // Phase 14: workers registered here (not QueueModule) to avoid circular dep
    PaymentWorker,
    ReconciliationWorker,
  ],
  exports: [TransactionsService, PaymentsService],
})
export class PaymentsModule {}

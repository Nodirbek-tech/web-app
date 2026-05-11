export interface DeliveryProviderCapability {
  canDeliverStars: boolean;
  canDeliverPremium: boolean;
  supportsRecipientValidation: boolean;
  supportsReconciliation: boolean;
  maxStarsPerDelivery: number | null;
  supportedPremiumMonths: number[];
  rateLimitPerMinute: number;
}

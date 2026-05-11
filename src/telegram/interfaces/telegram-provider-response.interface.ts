export interface NormalizedTelegramProviderResponse {
  success: boolean;
  provider: string;
  /** Error/status code */
  code?: string;
  message?: string;
  retryable: boolean;
  statusCode?: number;
  telegramErrorCode?: number;
  telegramDescription?: string;
  attempts?: number;
  metadata?: Record<string, unknown>;
  // Success payload fields
  providerRequestId?: string;
  providerResponseId?: string;
  providerPayload?: Record<string, unknown>;
}

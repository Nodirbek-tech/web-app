export type RouteStatus = 'READY' | 'WARNING' | 'BLOCKED' | 'NO_ROUTE';

export interface DeliveryInventoryAccountInfo {
  id: string;
  providerName?: string;
  availableStars: number;
  reservedStars: number;
  deliveredStars: number;
}

export interface DeliveryProviderAccountInfo {
  id: string;
  providerType: 'MOCK' | 'TELEGRAM_REAL';
  displayName: string;
  status: string;
  sessionStatus: string;
  priority: number;
}

export interface DeliveryProviderInfo {
  type: 'MOCK' | 'TELEGRAM_REAL';
  health: string;
  capabilities: object;
}

export interface RouteExclusion {
  accountId?: string;
  providerAccountId?: string;
  reason: string;
}

export interface DeliveryRoutePlan {
  success: boolean;
  orderId?: string;
  productType?: string;
  quantity: number;
  inventoryAccount?: DeliveryInventoryAccountInfo;
  providerAccount?: DeliveryProviderAccountInfo;
  deliveryProvider?: DeliveryProviderInfo;
  routeStatus: RouteStatus;
  reason: string;
  warnings: string[];
  exclusions?: RouteExclusion[];
}

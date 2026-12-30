import crypto from 'node:crypto';

export type ServerSubscriptionStatus =
  | 'pending'
  | 'active'
  | 'canceled'
  | 'grace_period'
  | 'on_hold'
  | 'paused'
  | 'expired'
  | 'revoked'
  | 'refunded';

export interface PlaySubscriptionV2LineItem {
  productId?: string;
  expiryTime?: string;
  autoRenewingPlan?: {
    autoRenewEnabled?: boolean;
  };
  offerDetails?: {
    basePlanId?: string;
  };
}

export interface PlaySubscriptionV2Response {
  subscriptionState?: string;
  startTime?: string;
  canceledStateContext?: unknown;
  lineItems?: PlaySubscriptionV2LineItem[];
}

export interface VerifiedEntitlementResult {
  verified: boolean;
  userId: string;
  productId: string;
  basePlanId: 'monthly' | 'yearly';
  purchaseTokenRef: string;
  status: ServerSubscriptionStatus;
  purchaseDateMs: number;
  expirationTimeMs: number | null;
  nextRenewalTimeMs: number | null;
  autoRenewEnabled: boolean;
  verifiedAtMs: number;
  grantsPremiumAccess: boolean;
}

/**
 * One-way HMAC-SHA256 reference so raw Google Play purchase tokens are never exposed in logs or clients.
 */
export function hashPurchaseToken(purchaseToken: string, pepper: string): string {
  return crypto.createHmac('sha256', pepper).update(purchaseToken).digest('hex');
}

export function validateVerifyRequestBody(
  body: unknown,
  allowedPackage: string,
  allowedProductIds: readonly string[],
): { valid: true; purchaseToken: string; productId: string; packageName: string } | { valid: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const purchaseToken = typeof obj.purchaseToken === 'string' ? obj.purchaseToken.trim() : '';
  const productId = typeof obj.productId === 'string' ? obj.productId.trim() : '';
  const packageName = typeof obj.packageName === 'string' ? obj.packageName.trim() : allowedPackage;

  if (purchaseToken.length < 20 || purchaseToken.length > 2048) {
    return { valid: false, error: 'Invalid purchase token format.' };
  }
  if (packageName !== allowedPackage) {
    return { valid: false, error: 'Package name does not match this application.' };
  }
  if (!allowedProductIds.includes(productId)) {
    return { valid: false, error: 'Unsupported subscription product ID.' };
  }
  return { valid: true, purchaseToken, productId, packageName };
}

export function mapPlaySubscriptionState(
  state: string | undefined,
  isRevoked: boolean = false,
): ServerSubscriptionStatus {
  if (isRevoked) return 'revoked';
  switch (state) {
    case 'SUBSCRIPTION_STATE_ACTIVE':
      return 'active';
    case 'SUBSCRIPTION_STATE_CANCELED':
      return 'canceled';
    case 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD':
      return 'grace_period';
    case 'SUBSCRIPTION_STATE_ON_HOLD':
      return 'on_hold';
    case 'SUBSCRIPTION_STATE_PAUSED':
      return 'paused';
    case 'SUBSCRIPTION_STATE_PENDING':
    case 'SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED':
      return 'pending';
    case 'SUBSCRIPTION_STATE_EXPIRED':
      return 'expired';
    default:
      return 'expired';
  }
}

export function evaluatePlayV2Response(params: {
  userId: string;
  purchaseToken: string;
  expectedProductId: string;
  tokenPepper: string;
  apiResponse: PlaySubscriptionV2Response;
  nowMs?: number;
  revoked?: boolean;
}): VerifiedEntitlementResult {
  const nowMs = params.nowMs ?? Date.now();
  const lineItem = params.apiResponse.lineItems?.find(
    (item) => item.productId === params.expectedProductId,
  );
  if (!lineItem) {
    throw new Error('Subscription product ID not found in Google Play response.');
  }

  const status = mapPlaySubscriptionState(params.apiResponse.subscriptionState, params.revoked);
  const purchaseDateMs = params.apiResponse.startTime
    ? Date.parse(params.apiResponse.startTime)
    : nowMs;
  const expirationTimeMs = lineItem.expiryTime ? Date.parse(lineItem.expiryTime) : null;
  const autoRenewEnabled = Boolean(lineItem.autoRenewingPlan?.autoRenewEnabled);
  const basePlanId: 'monthly' | 'yearly' =
    lineItem.offerDetails?.basePlanId === 'yearly' ? 'yearly' : 'monthly';

  const hasActiveWindow = expirationTimeMs !== null && expirationTimeMs > nowMs;
  const grantsPremiumAccess =
    hasActiveWindow &&
    (status === 'active' || status === 'canceled' || status === 'grace_period');

  return {
    verified: true,
    userId: params.userId,
    productId: params.expectedProductId,
    basePlanId,
    purchaseTokenRef: hashPurchaseToken(params.purchaseToken, params.tokenPepper),
    status,
    purchaseDateMs: Number.isFinite(purchaseDateMs) ? purchaseDateMs : nowMs,
    expirationTimeMs: expirationTimeMs !== null && Number.isFinite(expirationTimeMs) ? expirationTimeMs : null,
    nextRenewalTimeMs: autoRenewEnabled && hasActiveWindow ? expirationTimeMs : null,
    autoRenewEnabled,
    verifiedAtMs: nowMs,
    grantsPremiumAccess,
  };
}

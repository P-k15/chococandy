/**
 * CHOCOCANDY Frontend API Foundation (Phase 12.1)
 *
 * Domain service module layout reserved for Phase 12.2–12.5 integration:
 * - auth       -> ./auth (transport helpers ready; AuthContext swap deferred to Phase 12.2)
 * - products   -> future ./products.ts (uses API_ENDPOINTS.products)
 * - categories -> future ./categories.ts (uses API_ENDPOINTS.categories)
 * - stores     -> future ./stores.ts (uses API_ENDPOINTS.stores)
 * - cart       -> future ./cart.ts (uses API_ENDPOINTS.cart & API_ENDPOINTS.coupons)
 * - wishlist   -> future ./wishlist.ts (uses API_ENDPOINTS.wishlist)
 * - addresses  -> future ./addresses.ts (uses API_ENDPOINTS.addresses)
 * - checkout   -> future ./checkout.ts (uses API_ENDPOINTS.checkout)
 * - orders     -> future ./orders.ts (uses API_ENDPOINTS.orders & API_ENDPOINTS.payments)
 */

export { apiClient, buildApiUrl, createApiClient, getApiClient, resetApiClientCache } from './client';
export { API_ENDPOINTS } from './endpoints';
export { ApiError, extractApiErrorDetails, isApiError, parseApiErrorFromBody, parseApiErrorResponse } from './errors';
export { AUTH_TOKENS_STORAGE_KEY, createTokenStore, tokenStore } from './tokenStorage';
export { authTransport, createAuthTransport, mapApiUserProfile, type AuthTransport } from './auth';
export type * from './types';
export * from './mediaUrl';
export * from './catalog';
export * from './stores';
export * from './cart';
export * from './wishlist';
export * from './addresses';
export * from './checkoutOrders';
export * from './events';
export * from './admin';

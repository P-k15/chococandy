/**
 * Canonical CHOCOCANDY REST API endpoints aligned with Django backend URL routing.
 * Paths are relative to VITE_API_BASE_URL (http://127.0.0.1:8000/api).
 */
export const API_ENDPOINTS = {
  root: '/',
  health: '/health/',
  auth: {
    register: '/auth/register/',
    login: '/auth/login/',
    tokenRefresh: '/auth/token/refresh/',
    logout: '/auth/logout/',
    me: '/auth/me/',
    forgotPassword: '/auth/password/forgot/',
    resetPassword: '/auth/password/reset/',
    changePassword: '/auth/password/change/',
  },
  categories: {
    list: '/categories/',
    detail: (slug: string) => `/categories/${encodeURIComponent(slug)}/`,
    products: (slug: string) => `/categories/${encodeURIComponent(slug)}/products/`,
  },
  products: {
    list: '/products/',
    search: '/products/search/',
    detail: (identifier: string | number) => `/products/${encodeURIComponent(String(identifier))}/`,
  },
  stores: {
    list: '/stores/',
    serviceability: '/stores/serviceability/',
    detail: (storeId: number | string) => `/stores/${encodeURIComponent(String(storeId))}/`,
  },
  cart: {
    detail: '/cart/',
    summary: '/cart/summary/',
    items: '/cart/items/',
    itemDetail: (itemId: string) => `/cart/items/${encodeURIComponent(itemId)}/`,
    coupon: '/cart/coupon/',
  },
  coupons: {
    validate: '/coupons/validate/',
  },
  wishlist: {
    detail: '/wishlist/',
    count: '/wishlist/count/',
    items: '/wishlist/items/',
    itemDetail: (itemId: string) => `/wishlist/items/${encodeURIComponent(itemId)}/`,
    moveToCart: (itemId: string) => `/wishlist/items/${encodeURIComponent(itemId)}/move-to-cart/`,
  },
  addresses: {
    list: '/addresses/',
    detail: (addressId: string) => `/addresses/${encodeURIComponent(addressId)}/`,
    setDefault: (addressId: string) => `/addresses/${encodeURIComponent(addressId)}/set-default/`,
  },
  checkout: {
    validate: '/checkout/validate/',
  },
  orders: {
    list: '/orders/',
    detail: (orderId: string) => `/orders/${encodeURIComponent(orderId)}/`,
    status: (orderId: string) => `/orders/${encodeURIComponent(orderId)}/status/`,
    cancel: (orderId: string) => `/orders/${encodeURIComponent(orderId)}/cancel/`,
    paymentCreate: (orderId: string) => `/orders/${encodeURIComponent(orderId)}/payment/create/`,
    paymentVerify: (orderId: string) => `/orders/${encodeURIComponent(orderId)}/payment/verify/`,
  },
  payments: {
    webhook: '/payments/webhook/',
  },
  events: {
    inquiries: '/events/inquiries/',
    adminInquiries: '/events/inquiries/admin/',
    adminInquiryDetail: (inquiryId: string) =>
      `/events/inquiries/admin/${encodeURIComponent(inquiryId)}/`,
  },
  admin: {
    overview: '/admin/overview/',
  },
} as const;

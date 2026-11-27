import type {
  ApiCheckoutValidationResponse,
  ApiOrderDetail,
  ApiOrderPayment,
  ApiOrderStatus,
  ApiOrderSummary,
  ApiPaginatedResponse,
} from '@/types';
import { apiClient } from './client';

export interface ValidateCheckoutPayload {
  readonly address_id?: string | null;
  readonly billing_address_id?: string | null;
  readonly store_id?: number | null;
}

export interface CreateOrderPayload {
  readonly address_id?: string | null;
  readonly billing_address_id?: string | null;
  readonly store_id?: number | null;
  readonly payment_method: 'cod' | 'razorpay';
  readonly idempotency_key: string;
  readonly notes?: string | null;
}

export interface OrderListQuery {
  readonly page?: number;
  readonly page_size?: number;
  readonly status?: string;
}

export interface CreateGatewayPaymentResponse {
  readonly order_id: string;
  readonly order_number: string;
  readonly payment_id?: string;
  readonly gateway: string;
  readonly gateway_order_id: string;
  readonly amount: number | string;
  readonly amount_decimal?: string;
  readonly currency: string;
  readonly key_id?: string;
  readonly mode?: string;
  readonly reused?: boolean;
}

export interface VerifyGatewayPaymentPayload {
  readonly razorpay_order_id: string;
  readonly razorpay_payment_id: string;
  readonly razorpay_signature: string;
}

export interface VerifyGatewayPaymentResponse {
  readonly verified: boolean;
  readonly idempotent_replay?: boolean;
  readonly payment: ApiOrderPayment;
  readonly order: ApiOrderDetail;
}

export interface ReportGatewayFailurePayload {
  readonly razorpay_order_id: string;
  readonly razorpay_payment_id?: string;
  readonly error_code?: string;
  readonly error_description?: string;
  readonly reason?: string;
}

export function generateIdempotencyKey(prefix = 'chk'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const checkoutOrdersApi = {
  validateCheckout(payload: ValidateCheckoutPayload = {}): Promise<ApiCheckoutValidationResponse> {
    return apiClient.post<ApiCheckoutValidationResponse>('/checkout/validate/', payload);
  },

  createOrder(payload: CreateOrderPayload): Promise<ApiOrderDetail> {
    return apiClient.post<ApiOrderDetail>('/orders/', payload);
  },

  listOrders(query: OrderListQuery = {}): Promise<ApiPaginatedResponse<ApiOrderSummary>> {
    return apiClient.get<ApiPaginatedResponse<ApiOrderSummary>>('/orders/', {
      query: {
        page: query.page,
        page_size: query.page_size,
        status: query.status || undefined,
      },
    });
  },

  getOrderDetail(orderId: string): Promise<ApiOrderDetail> {
    return apiClient.get<ApiOrderDetail>(`/orders/${encodeURIComponent(orderId)}/`);
  },

  getOrderStatus(orderId: string): Promise<ApiOrderStatus> {
    return apiClient.get<ApiOrderStatus>(`/orders/${encodeURIComponent(orderId)}/status/`);
  },

  cancelOrder(
    orderId: string,
    reason?: string,
  ): Promise<{ message: string; order: ApiOrderDetail; refund_status?: string }> {
    return apiClient.post(`/orders/${encodeURIComponent(orderId)}/cancel/`, {
      reason: reason?.trim() || 'Customer requested cancellation',
    });
  },

  createPaymentOrder(orderId: string): Promise<CreateGatewayPaymentResponse> {
    return apiClient.post<CreateGatewayPaymentResponse>(
      `/orders/${encodeURIComponent(orderId)}/payment/create/`,
      {},
    );
  },

  verifyPayment(
    orderId: string,
    payload: VerifyGatewayPaymentPayload,
  ): Promise<VerifyGatewayPaymentResponse> {
    return apiClient.post<VerifyGatewayPaymentResponse>(
      `/orders/${encodeURIComponent(orderId)}/payment/verify/`,
      payload,
    );
  },

  reportPaymentFailure(
    orderId: string,
    payload: ReportGatewayFailurePayload,
  ): Promise<{ recorded: boolean; payment: ApiOrderPayment; order: ApiOrderDetail }> {
    return apiClient.post(
      `/orders/${encodeURIComponent(orderId)}/payment/fail/`,
      payload,
    );
  },
};

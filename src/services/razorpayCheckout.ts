import { getFrontendEnv } from '@/config/env';
import { CURRENCY_SYMBOL } from '@/data';
import {
  checkoutOrdersApi,
  isApiError,
  type CreateGatewayPaymentResponse,
} from '@/services/api';
import type { ApiOrderDetail } from '@/types';

export const RAZORPAY_CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

export interface RazorpaySuccessResponse {
  readonly razorpay_payment_id: string;
  readonly razorpay_order_id: string;
  readonly razorpay_signature: string;
}

export interface RazorpayErrorPayload {
  readonly code?: string;
  readonly description?: string;
  readonly source?: string;
  readonly step?: string;
  readonly reason?: string;
  readonly metadata?: {
    readonly order_id?: string;
    readonly payment_id?: string;
  };
}

export interface RazorpayFailedEvent {
  readonly error?: RazorpayErrorPayload;
}

export interface RazorpayCheckoutOptions {
  readonly key: string;
  readonly amount: number;
  readonly currency: string;
  readonly name: string;
  readonly description: string;
  readonly order_id: string;
  readonly prefill?: {
    readonly name?: string;
    readonly email?: string;
    readonly contact?: string;
  };
  readonly notes?: Readonly<Record<string, string>>;
  readonly theme?: {
    readonly color?: string;
  };
  readonly modal?: {
    readonly confirm_close?: boolean;
    readonly ondismiss?: () => void;
  };
  readonly handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
}

export interface RazorpayInstance {
  open(): void;
  close?: () => void;
  on(event: 'payment.failed', callback: (event: RazorpayFailedEvent) => void): void;
}

export type RazorpayConstructor = new (options: RazorpayCheckoutOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let scriptLoadPromise: Promise<boolean> | null = null;

/** Reset cached Checkout.js script loader promise (used in isolated tests). */
export function resetRazorpayScriptLoader(): void {
  scriptLoadPromise = null;
}

function findExistingScript(scriptUrl: string): HTMLScriptElement | null {
  const candidates = [
    ...Array.from(document.head?.childNodes ?? []),
    ...Array.from(document.body?.childNodes ?? []),
  ];
  for (const node of candidates) {
    if (
      node.nodeType === 1 &&
      node.nodeName?.toLowerCase() === 'script'
    ) {
      const el = node as HTMLScriptElement;
      const srcAttr = el.getAttribute?.('src') ?? el.src ?? '';
      if (srcAttr === scriptUrl) {
        return el;
      }
    }
  }
  return null;
}

/**
 * Dynamically load Razorpay's official Standard Checkout script once and cache the Promise.
 * Returns false gracefully if offline, blocked, or running in non-DOM environments.
 */
export function loadRazorpayScript(
  scriptUrl: string = RAZORPAY_CHECKOUT_SCRIPT_URL,
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }

  if (typeof window.Razorpay === 'function') {
    return Promise.resolve(true);
  }

  if (scriptLoadPromise !== null) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<boolean>((resolve) => {
    const existing = findExistingScript(scriptUrl);

    if (existing) {
      if (existing.getAttribute?.('data-rzp-loaded') === 'true' && typeof window.Razorpay === 'function') {
        resolve(true);
        return;
      }
      const onLoad = () => {
        existing.setAttribute?.('data-rzp-loaded', 'true');
        resolve(typeof window.Razorpay === 'function');
      };
      const onError = () => {
        scriptLoadPromise = null;
        resolve(false);
      };
      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.setAttribute('src', scriptUrl);
    script.src = scriptUrl;
    script.async = true;

    const timer = window.setTimeout(() => {
      scriptLoadPromise = null;
      resolve(typeof window.Razorpay === 'function');
    }, 15_000);

    const handleLoad = () => {
      window.clearTimeout(timer);
      script.setAttribute?.('data-rzp-loaded', 'true');
      resolve(typeof window.Razorpay === 'function');
    };

    const handleError = () => {
      window.clearTimeout(timer);
      scriptLoadPromise = null;
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
      resolve(false);
    };

    script.onload = handleLoad;
    script.onerror = handleError;

    (document.head ?? document.body).appendChild(script);
  });

  return scriptLoadPromise;
}

export function formatPayableAmountDisplay(
  gatewayOrder: Pick<CreateGatewayPaymentResponse, 'amount' | 'amount_decimal'>,
): string {
  if (gatewayOrder.amount_decimal && gatewayOrder.amount_decimal.trim()) {
    return gatewayOrder.amount_decimal.trim();
  }
  if (typeof gatewayOrder.amount === 'number' && Number.isFinite(gatewayOrder.amount)) {
    return (gatewayOrder.amount / 100).toFixed(2);
  }
  return String(gatewayOrder.amount ?? '0.00');
}

function resolvePublicKeyId(gatewayOrder: CreateGatewayPaymentResponse): {
  keyId: string | null;
  error?: string;
} {
  const { razorpayKeyId } = getFrontendEnv();
  const candidate = (gatewayOrder.key_id || razorpayKeyId || '').trim();
  if (
    !candidate ||
    candidate.startsWith('YOUR_') ||
    candidate.startsWith('replace-with-')
  ) {
    return {
      keyId: null,
      error: 'Razorpay public Key ID is not configured.',
    };
  }
  const serverMode = (gatewayOrder.mode || 'test').trim().toLowerCase();
  if (serverMode === 'test' && candidate.startsWith('rzp_live_')) {
    return {
      keyId: null,
      error: 'Live payment key is blocked while Razorpay test mode is active.',
    };
  }
  return { keyId: candidate };
}

export type RazorpayStage = 'preparing' | 'modal_open' | 'verifying';

export interface RazorpayPrefillDetails {
  readonly name?: string;
  readonly email?: string;
  readonly contact?: string;
}

export type RazorpayCheckoutOutcome =
  | {
      readonly status: 'paid';
      readonly order: ApiOrderDetail;
      readonly idempotentReplay: boolean;
    }
  | {
      readonly status: 'unavailable';
      readonly message: string;
      readonly order: ApiOrderDetail;
    }
  | {
      readonly status: 'script_error';
      readonly message: string;
      readonly gatewayOrder: CreateGatewayPaymentResponse;
      readonly order: ApiOrderDetail;
    }
  | {
      readonly status: 'dismissed';
      readonly message: string;
      readonly gatewayOrder: CreateGatewayPaymentResponse;
      readonly order: ApiOrderDetail;
    }
  | {
      readonly status: 'failed';
      readonly message: string;
      readonly errorCode?: string;
      readonly gatewayOrder: CreateGatewayPaymentResponse;
      readonly order: ApiOrderDetail;
    }
  | {
      readonly status: 'verification_failed';
      readonly message: string;
      readonly gatewayOrder: CreateGatewayPaymentResponse;
      readonly order: ApiOrderDetail;
    };

/**
 * Execute the authoritative Razorpay Standard Web Checkout flow:
 * 1. Create or reuse a server-side Razorpay order (/api/orders/<id>/payment/create/)
 * 2. Load checkout.razorpay.com/v1/checkout.js
 * 3. Launch official Razorpay Checkout modal using server amount/currency/order_id/public key
 * 4. Verify signature server-side (/api/orders/<id>/payment/verify/) before reporting paid
 * 5. Report payment.failed & handle modal dismissal gracefully for safe retries
 */
export async function runRazorpayCheckoutFlow(params: {
  readonly order: ApiOrderDetail;
  readonly prefill?: RazorpayPrefillDetails;
  readonly onStageChange?: (stage: RazorpayStage) => void;
}): Promise<RazorpayCheckoutOutcome> {
  const { order, prefill, onStageChange } = params;

  onStageChange?.('preparing');

  let gatewayOrder: CreateGatewayPaymentResponse;
  try {
    gatewayOrder = await checkoutOrdersApi.createPaymentOrder(order.id);
  } catch (err) {
    const message = isApiError(err)
      ? err.message
      : 'Razorpay payment gateway is unavailable.';
    return {
      status: 'unavailable',
      message,
      order,
    };
  }

  const { keyId, error: keyError } = resolvePublicKeyId(gatewayOrder);
  if (!keyId) {
    return {
      status: 'unavailable',
      message: keyError || 'Razorpay public Key ID is not configured.',
      order,
    };
  }

  const amountPaise =
    typeof gatewayOrder.amount === 'number'
      ? Math.round(gatewayOrder.amount)
      : Number.parseInt(String(gatewayOrder.amount), 10);
  if (!Number.isFinite(amountPaise) || amountPaise < 100 || !gatewayOrder.gateway_order_id) {
    return {
      status: 'unavailable',
      message: 'Received an invalid payment order initialization payload from the server.',
      order,
    };
  }

  const scriptLoaded = await loadRazorpayScript();
  if (!scriptLoaded || typeof window.Razorpay !== 'function') {
    return {
      status: 'script_error',
      message:
        'Unable to load Razorpay Checkout (checkout.razorpay.com). Please check your internet connection or allow scripts, then retry.',
      gatewayOrder,
      order,
    };
  }

  const displayAmount = formatPayableAmountDisplay(gatewayOrder);

  return new Promise<RazorpayCheckoutOutcome>((resolve) => {
    let settled = false;
    let verificationStarted = false;

    const finish = (outcome: RazorpayCheckoutOutcome) => {
      if (!settled) {
        settled = true;
        resolve(outcome);
      }
    };

    try {
      const RazorpayCtor = window.Razorpay!;
      const rzp = new RazorpayCtor({
        key: keyId,
        amount: amountPaise,
        currency: gatewayOrder.currency || 'INR',
        name: 'CHOCOCANDY ದಾವಣಗೆರೆ',
        description: `Order ${order.order_number} (${CURRENCY_SYMBOL}${displayAmount})`,
        order_id: gatewayOrder.gateway_order_id,
        prefill: prefill
          ? {
              name: prefill.name,
              email: prefill.email,
              contact: prefill.contact,
            }
          : undefined,
        notes: {
          order_id: order.id,
          order_number: order.order_number,
        },
        theme: {
          color: '#5D238E',
        },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            if (!verificationStarted) {
              finish({
                status: 'dismissed',
                message: `Payment window closed before completion for order ${order.order_number}. You can retry online payment anytime before it expires.`,
                gatewayOrder,
                order,
              });
            }
          },
        },
        handler: async (paymentResponse: RazorpaySuccessResponse) => {
          if (verificationStarted) {
            return;
          }
          verificationStarted = true;
          onStageChange?.('verifying');

          try {
            const verification = await checkoutOrdersApi.verifyPayment(order.id, {
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
            });
            finish({
              status: 'paid',
              order: verification.order,
              idempotentReplay: Boolean(verification.idempotent_replay),
            });
          } catch (verifyErr) {
            const msg = isApiError(verifyErr)
              ? verifyErr.message
              : 'Payment could not be verified due to a network or server error. Please check your order status before retrying.';
            finish({
              status: 'verification_failed',
              message: msg,
              gatewayOrder,
              order,
            });
          }
        },
      });

      rzp.on('payment.failed', (failureEvent: RazorpayFailedEvent) => {
        const errPayload = failureEvent?.error;
        const errorCode = errPayload?.code || 'PAYMENT_FAILED';
        const description =
          errPayload?.description ||
          errPayload?.reason ||
          'Payment failed inside Razorpay checkout. Please try again.';

        // Persist failure details safely on the pending payment attempt without trusting client for paid state.
        void checkoutOrdersApi
          .reportPaymentFailure(order.id, {
            razorpay_order_id: errPayload?.metadata?.order_id || gatewayOrder.gateway_order_id,
            razorpay_payment_id: errPayload?.metadata?.payment_id || '',
            error_code: errorCode,
            error_description: description,
            reason: errPayload?.reason || '',
          })
          .catch(() => undefined);

        finish({
          status: 'failed',
          message: description,
          errorCode,
          gatewayOrder,
          order,
        });
      });

      onStageChange?.('modal_open');
      rzp.open();
    } catch {
      finish({
        status: 'script_error',
        message: 'Unable to open Razorpay Checkout modal right now. Please retry.',
        gatewayOrder,
        order,
      });
    }
  });
}

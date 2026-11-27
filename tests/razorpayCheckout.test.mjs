import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  flushAsyncTicks,
  installTestDomEnvironment,
} from './helpers/domShim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const require = createRequire(path.join(projectRoot, 'package.json'));
const { createServer } = require('vite');

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_PRODUCT_UUID = '11111111-1111-4111-8111-111111111111';
const SAMPLE_CART_ITEM_UUID = '22222222-2222-4222-8222-222222222222';
const SAMPLE_ADDRESS_UUID = '44444444-4444-4444-8444-444444444444';
const SAMPLE_ORDER_UUID = '55555555-5555-4555-8555-555555555555';

function makeCustomerUser() {
  return {
    id: 101,
    email: 'asha@example.com',
    first_name: 'Asha',
    last_name: 'Rao',
    phone_number: '9876543210',
    date_of_birth: null,
    profile_picture: null,
    role: 'customer',
    date_joined: '2026-11-10T10:00:00Z',
  };
}

function makeOrderPayload(overrides = {}) {
  return {
    id: SAMPLE_ORDER_UUID,
    order_number: 'ORD-RZP-TEST-101',
    order_status: 'pending',
    payment_status: 'pending',
    payment_method: 'razorpay',
    subtotal: '200.00',
    shipping_charge: '40.00',
    discount_amount: '0.00',
    total_amount: '240.00',
    coupon_code: null,
    store: { id: 3, name: 'CHOCOCANDY Davangere', slug: 'davangere' },
    shipping_address_snapshot: {
      full_name: 'Asha Rao',
      phone_number: '9876543210',
      address_line_1: '12 Residency Road',
      city: 'Davangere',
      state: 'Karnataka',
      pincode: '577001',
    },
    billing_address_snapshot: {},
    notes: null,
    items: [],
    payments: [],
    refunds: [],
    created_at: '2026-11-27T10:00:00Z',
    updated_at: '2026-11-27T10:00:00Z',
    ...overrides,
  };
}

describe('CHOCOCANDY — Razorpay Standard Web Checkout Integration', () => {
  let viteServer;
  let env;
  let React;
  let createRoot;
  let MemoryRouter;
  let Route;
  let Routes;
  let envModule;
  let apiModule;
  let contextModule;
  let pagesModule;
  let razorpayModule;

  before(async () => {
    env = installTestDomEnvironment();
    viteServer = await createServer({
      root: projectRoot,
      server: { middlewareMode: true, hmr: false },
      ssr: {
        noExternal: ['react-router-dom', 'react-router'],
        resolve: { conditions: ['import', 'module', 'default'], externalConditions: ['import', 'node'] },
      },
      appType: 'custom',
      logLevel: 'silent',
    });

    React = require('react');
    ({ createRoot } = require('react-dom/client'));
    ({ MemoryRouter, Route, Routes } = await viteServer.ssrLoadModule('react-router-dom'));

    envModule = await viteServer.ssrLoadModule('/src/config/env.ts');
    apiModule = await viteServer.ssrLoadModule('/src/services/api/index.ts');
    contextModule = await viteServer.ssrLoadModule('/src/context/index.ts');
    pagesModule = await viteServer.ssrLoadModule('/src/pages/index.ts');
    razorpayModule = await viteServer.ssrLoadModule('/src/services/razorpayCheckout.ts');
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  beforeEach(() => {
    env.document.head.innerHTML = '';
    env.document.body.innerHTML = '';
    delete env.window.Razorpay;
    razorpayModule.resetRazorpayScriptLoader();
    envModule.resetFrontendEnvCache();
    apiModule.tokenStore.clearTokens();
    apiModule.resetApiClientCache();
  });

  function setupScriptAutoLoad(behavior = 'success', mockCtor) {
    const origAppend = env.document.head.appendChild.bind(env.document.head);
    const appendedScripts = [];
    env.document.head.appendChild = (node) => {
      const res = origAppend(node);
      if (node.nodeName?.toLowerCase() === 'script') {
        appendedScripts.push(node);
        queueMicrotask(() => {
          if (behavior === 'success') {
            env.window.Razorpay = mockCtor;
            node.onload?.();
          } else {
            node.onerror?.();
          }
        });
      }
      return res;
    };
    return {
      appendedScripts,
      restore: () => {
        env.document.head.appendChild = origAppend;
      },
    };
  }

  async function mountCheckoutWithOrdersRoute(initialRoute = '/checkout') {
    const container = env.document.createElement('div');
    env.document.body.appendChild(container);
    apiModule.tokenStore.setTokens({ access: 'acc-test', refresh: 'ref-test' });
    const root = createRoot(container);

    await React.act(async () => {
      root.render(
        React.createElement(
          MemoryRouter,
          { initialEntries: [initialRoute] },
          React.createElement(
            contextModule.AppProviders,
            null,
            React.createElement(
              Routes,
              null,
              React.createElement(Route, { path: '/checkout', element: React.createElement(pagesModule.CheckoutPage) }),
              React.createElement(Route, { path: '/orders/:orderId', element: React.createElement(pagesModule.OrdersPage) }),
              React.createElement(Route, { path: '/orders', element: React.createElement(pagesModule.OrdersPage) }),
            ),
          ),
        ),
      );
      await flushAsyncTicks(35);
    });

    return {
      container,
      unmount: async () => {
        await React.act(async () => {
          root.unmount();
          await flushAsyncTicks(15);
        });
      },
    };
  }

  function installCheckoutFetchMock(handlers = {}) {
    let cartEmptyAfterOrder = false;
    let currentOrder = makeOrderPayload();
    const counters = { createOrderCalls: 0, paymentCreateCalls: 0, verifyCalls: 0, failCalls: 0 };
    const captured = {};

    globalThis.fetch = async (url, init = {}) => {
      const target = String(url);
      const method = (init?.method || 'GET').toUpperCase();

      if (target.endsWith('/auth/me/')) return jsonResponse(makeCustomerUser());
      if (target.endsWith('/stores/')) return jsonResponse({ count: 1, results: [{ id: 3, name: 'CHOCOCANDY Davangere', slug: 'davangere', is_active: true }] });
      if (target.endsWith('/wishlist/')) return jsonResponse({ id: 'w-1', items: [], count: 0 });
      if (target.endsWith('/cart/')) {
        if (cartEmptyAfterOrder) {
          return jsonResponse({
            id: 'c-1',
            items: [],
            coupon: null,
            summary: { item_count: 0, total_quantity: 0, subtotal: '0.00', shipping_charge: '0.00', discount_amount: '0.00', total_amount: '0.00' },
          });
        }
        return jsonResponse({
          id: 'c-1',
          items: [
            {
              id: SAMPLE_CART_ITEM_UUID,
              product: {
                id: SAMPLE_PRODUCT_UUID,
                name: 'Artisan Chocolate Gift Box',
                slug: 'artisan-chocolate-gift-box',
                price: '200.00',
                is_available: true,
                is_active: true,
              },
              quantity: 1,
              unit_price: '200.00',
              line_total: '200.00',
              is_available_for_purchase: true,
            },
          ],
          coupon: null,
          summary: { item_count: 1, total_quantity: 1, subtotal: '200.00', shipping_charge: '40.00', discount_amount: '0.00', total_amount: '240.00' },
        });
      }
      if (target.endsWith('/addresses/')) {
        return jsonResponse([
          {
            id: SAMPLE_ADDRESS_UUID,
            full_name: 'Asha Rao',
            phone_number: '9876543210',
            address_line_1: '12 Residency Road',
            city: 'Davangere',
            state: 'Karnataka',
            pincode: '577001',
            address_type: 'home',
            is_default: true,
          },
        ]);
      }
      if (target.endsWith('/checkout/validate/')) {
        return jsonResponse({
          valid: true,
          pincode_serviceable: true,
          store: { id: 3, name: 'CHOCOCANDY Davangere', slug: 'davangere' },
          summary: { item_count: 1, total_quantity: 1, subtotal: '200.00', shipping_charge: '40.00', discount_amount: '0.00', total_amount: '240.00', currency: 'INR' },
        });
      }
      if (target.endsWith('/orders/') && method === 'POST') {
        counters.createOrderCalls += 1;
        captured.orderPayload = JSON.parse(init.body);
        cartEmptyAfterOrder = true;
        if (handlers.onCreateOrder) return handlers.onCreateOrder(captured.orderPayload, counters.createOrderCalls);
        currentOrder = makeOrderPayload({
          payment_method: captured.orderPayload.payment_method,
          order_status: captured.orderPayload.payment_method === 'cod' ? 'confirmed' : 'pending',
        });
        return jsonResponse(currentOrder, 201);
      }
      if (target.endsWith(`/orders/${SAMPLE_ORDER_UUID}/payment/create/`) && method === 'POST') {
        counters.paymentCreateCalls += 1;
        if (handlers.onPaymentCreate) return handlers.onPaymentCreate(counters.paymentCreateCalls);
        return jsonResponse({
          order_id: SAMPLE_ORDER_UUID,
          order_number: 'ORD-RZP-TEST-101',
          payment_id: 'pay-rec-1',
          gateway: 'razorpay',
          gateway_order_id: `order_rzp_${counters.paymentCreateCalls}`,
          amount: 24000,
          amount_decimal: '240.00',
          currency: 'INR',
          key_id: 'rzp_test_frontend_key',
          mode: 'test',
          reused: false,
        });
      }
      if (target.endsWith(`/orders/${SAMPLE_ORDER_UUID}/payment/verify/`) && method === 'POST') {
        counters.verifyCalls += 1;
        captured.verifyPayload = JSON.parse(init.body);
        if (handlers.onPaymentVerify) return handlers.onPaymentVerify(captured.verifyPayload, counters.verifyCalls);
        currentOrder = makeOrderPayload({ order_status: 'confirmed', payment_status: 'paid' });
        return jsonResponse({
          verified: true,
          idempotent_replay: false,
          payment: { id: 'pay-rec-1', status: 'paid', signature_verified: true },
          order: currentOrder,
        });
      }
      if (target.endsWith(`/orders/${SAMPLE_ORDER_UUID}/payment/fail/`) && method === 'POST') {
        counters.failCalls += 1;
        captured.failPayload = JSON.parse(init.body);
        if (handlers.onPaymentFail) return handlers.onPaymentFail(captured.failPayload);
        currentOrder = makeOrderPayload({
          order_status: 'pending',
          payment_status: 'failed',
          payments: [{ id: 'pay-rec-1', status: 'failed', failure_reason: captured.failPayload.error_description }],
        });
        return jsonResponse({
          recorded: true,
          payment: { id: 'pay-rec-1', status: 'failed', failure_reason: captured.failPayload.error_description },
          order: currentOrder,
        });
      }
      if (target.endsWith(`/orders/${SAMPLE_ORDER_UUID}/`) && method === 'GET') {
        if (handlers.onGetOrder) return handlers.onGetOrder();
        return jsonResponse(currentOrder);
      }
      if (target.includes('/orders') && method === 'GET') {
        return jsonResponse({ count: 1, total_pages: 1, page: 1, page_size: 10, results: [currentOrder] });
      }
      return jsonResponse({ detail: `Unhandled ${target}` }, 404);
    };

    return { counters, captured };
  }

  it('loads https://checkout.razorpay.com/v1/checkout.js once, caches promise, and recovers on script load error', async () => {
    // 1. Simulate script error -> resolves false and clears cached promise so retry can recover
    const failHook = setupScriptAutoLoad('error');
    const firstTry = await razorpayModule.loadRazorpayScript();
    assert.equal(firstTry, false);
    assert.equal(failHook.appendedScripts.length, 1);
    assert.equal(failHook.appendedScripts[0].getAttribute('src'), 'https://checkout.razorpay.com/v1/checkout.js');
    failHook.restore();

    // 2. Retry succeeds and deduplicates concurrent load calls
    const MockRazorpay = function () {};
    const okHook = setupScriptAutoLoad('success', MockRazorpay);
    const [r1, r2] = await Promise.all([
      razorpayModule.loadRazorpayScript(),
      razorpayModule.loadRazorpayScript(),
    ]);
    assert.equal(r1, true);
    assert.equal(r2, true);
    assert.equal(okHook.appendedScripts.length, 1);
    okHook.restore();
  });

  it('prevents duplicate submissions, opens Razorpay modal with server order/amount/public key, verifies signature, and redirects to confirmed order', async () => {
    let receivedOptions = null;
    let openCount = 0;

    function MockRazorpay(opts) {
      receivedOptions = opts;
      return {
        on: () => {},
        open: () => {
          openCount += 1;
          queueMicrotask(() => {
            opts.handler({
              razorpay_order_id: opts.order_id,
              razorpay_payment_id: 'pay_test_999',
              razorpay_signature: 'sig_hmac_test_999',
            });
          });
        },
      };
    }

    const hook = setupScriptAutoLoad('success', MockRazorpay);
    const { counters, captured } = installCheckoutFetchMock();
    const mounted = await mountCheckoutWithOrdersRoute('/checkout');

    try {
      const razorpayRadio = mounted.container
        .querySelectorAll('input')
        .find((el) => el.getAttribute('type') === 'radio' && el.value === 'razorpay');
      await React.act(async () => {
        razorpayRadio.click();
        await flushAsyncTicks();
      });

      const payBtn = mounted.container
        .querySelectorAll('button')
        .find((b) => b.textContent.includes('Proceed to Payment'));
      assert.ok(payBtn);

      // Simulate rapid duplicate clicks before React commits disabled state
      await React.act(async () => {
        payBtn.click();
        payBtn.click();
        payBtn.click();
        await flushAsyncTicks(40);
      });

      assert.equal(counters.createOrderCalls, 1, 'Duplicate clicks create only 1 internal order');
      assert.equal(counters.paymentCreateCalls, 1, 'Duplicate clicks initialize only 1 Razorpay order');
      assert.equal(openCount, 1, 'Modal opened once');
      assert.equal(receivedOptions.order_id, 'order_rzp_1');
      assert.equal(receivedOptions.amount, 24000, 'Server paise amount used directly');
      assert.equal(receivedOptions.currency, 'INR');
      assert.equal(receivedOptions.key, 'rzp_test_frontend_key');
      assert.equal(receivedOptions.prefill.email, 'asha@example.com');

      assert.equal(counters.verifyCalls, 1);
      assert.deepEqual(captured.verifyPayload, {
        razorpay_order_id: 'order_rzp_1',
        razorpay_payment_id: 'pay_test_999',
        razorpay_signature: 'sig_hmac_test_999',
      });

      // Navigated to confirmed paid OrdersPage
      assert.match(mounted.container.textContent, /Payment Verified & Order Confirmed!/i);
      assert.match(mounted.container.textContent, /ORD-RZP-TEST-101/);
    } finally {
      hook.restore();
      await mounted.unmount();
    }
  });

  it('handles modal dismissal and payment.failed gracefully with /payment/fail/ reporting and retry flow', async () => {
    let phase = 'dismiss';
    const registeredHandlers = {};

    function MockRazorpay(opts) {
      return {
        on: (evt, cb) => {
          registeredHandlers[evt] = cb;
        },
        open: () => {
          queueMicrotask(() => {
            if (phase === 'dismiss') {
              opts.modal?.ondismiss?.();
            } else if (phase === 'fail') {
              registeredHandlers['payment.failed']?.({
                error: {
                  code: 'BAD_REQUEST_ERROR',
                  description: 'Card declined in Razorpay sandbox',
                  reason: 'payment_failed',
                  metadata: { order_id: opts.order_id, payment_id: 'pay_failed_abc' },
                },
              });
            } else if (phase === 'succeed') {
              opts.handler({
                razorpay_order_id: opts.order_id,
                razorpay_payment_id: 'pay_retry_ok',
                razorpay_signature: 'sig_retry_ok',
              });
            }
          });
        },
      };
    }

    const hook = setupScriptAutoLoad('success', MockRazorpay);
    const { counters, captured } = installCheckoutFetchMock();
    const mounted = await mountCheckoutWithOrdersRoute('/checkout');

    try {
      const razorpayRadio = mounted.container
        .querySelectorAll('input')
        .find((el) => el.getAttribute('type') === 'radio' && el.value === 'razorpay');
      await React.act(async () => {
        razorpayRadio.click();
        await flushAsyncTicks();
      });

      // 1. Trigger checkout -> dismiss modal
      const payBtn = mounted.container.querySelectorAll('button').find((b) => b.textContent.includes('Proceed to Payment'));
      await React.act(async () => {
        payBtn.click();
        await flushAsyncTicks(30);
      });

      assert.equal(counters.verifyCalls, 0);
      assert.match(mounted.container.textContent, /Payment window closed before completion/i);

      // 2. Click Complete Online Payment -> simulate payment.failed
      phase = 'fail';
      const completeBtn = mounted.container.querySelectorAll('button').find((b) => b.textContent.includes('Complete Online Payment'));
      assert.ok(completeBtn);
      await React.act(async () => {
        completeBtn.click();
        await flushAsyncTicks(30);
      });

      assert.equal(counters.failCalls, 1);
      assert.equal(captured.failPayload.error_code, 'BAD_REQUEST_ERROR');
      assert.match(mounted.container.textContent, /Card declined in Razorpay sandbox/i);

      // 3. Retry -> succeeds & verifies cleanly
      phase = 'succeed';
      const retryBtn = mounted.container.querySelectorAll('button').find((b) => b.textContent.includes('Retry Online Payment'));
      assert.ok(retryBtn);
      await React.act(async () => {
        retryBtn.click();
        await flushAsyncTicks(40);
      });

      assert.equal(counters.verifyCalls, 1);
      assert.match(mounted.container.textContent, /Payment Verified & Order Confirmed!/i);
    } finally {
      hook.restore();
      await mounted.unmount();
    }
  });

  it('rejects forged verification signature safely on frontend without marking order paid and surfaces error', async () => {
    function MockRazorpay(opts) {
      return {
        on: () => {},
        open: () => {
          queueMicrotask(() => {
            opts.handler({
              razorpay_order_id: opts.order_id,
              razorpay_payment_id: 'pay_forged',
              razorpay_signature: 'invalid_sig',
            });
          });
        },
      };
    }

    const hook = setupScriptAutoLoad('success', MockRazorpay);
    installCheckoutFetchMock({
      onPaymentVerify: () =>
        jsonResponse(
          {
            success: false,
            error: {
              code: 'validation_error',
              message: 'Invalid payment signature.',
              status_code: 400,
            },
          },
          400,
        ),
    });
    const mounted = await mountCheckoutWithOrdersRoute('/checkout');

    try {
      const razorpayRadio = mounted.container
        .querySelectorAll('input')
        .find((el) => el.getAttribute('type') === 'radio' && el.value === 'razorpay');
      await React.act(async () => {
        razorpayRadio.click();
        await flushAsyncTicks();
      });

      const payBtn = mounted.container.querySelectorAll('button').find((b) => b.textContent.includes('Proceed to Payment'));
      await React.act(async () => {
        payBtn.click();
        await flushAsyncTicks(35);
      });

      assert.match(mounted.container.textContent, /Invalid payment signature/i);
      assert.doesNotMatch(mounted.container.textContent, /Payment Verified & Order Confirmed!/i);
      assert.ok(
        mounted.container.querySelectorAll('button').find((b) => b.textContent.includes('Retry Online Payment')),
        'Retry button remains available after verification failure',
      );
    } finally {
      hook.restore();
      await mounted.unmount();
    }
  });

  it('supports retrying failed Razorpay payments on OrdersPage', async () => {
    function MockRazorpay(opts) {
      return {
        on: () => {},
        open: () => {
          queueMicrotask(() => {
            opts.handler({
              razorpay_order_id: opts.order_id,
              razorpay_payment_id: 'pay_orders_retry',
              razorpay_signature: 'sig_orders_retry',
            });
          });
        },
      };
    }

    const hook = setupScriptAutoLoad('success', MockRazorpay);
    const ordersMock = installCheckoutFetchMock({
      onGetOrder: () =>
        jsonResponse(
          makeOrderPayload({
            order_status: 'pending',
            payment_status: 'failed',
            payments: [{ id: 'p-1', status: 'failed', failure_reason: 'Previous OTP expired' }],
          }),
        ),
    });

    // OrdersPage displays failure reason and Retry Online Payment button -> retry succeeds
    const mountedOrders = await mountCheckoutWithOrdersRoute(`/orders/${SAMPLE_ORDER_UUID}`);
    try {
      assert.match(mountedOrders.container.textContent, /Previous OTP expired/);
      const retryBtn = mountedOrders.container
        .querySelectorAll('button')
        .find((b) => b.textContent.includes('Retry Online Payment'));
      assert.ok(retryBtn, 'Retry button visible for failed payment on pending order');

      await React.act(async () => {
        retryBtn.click();
        await flushAsyncTicks(40);
      });

      assert.equal(ordersMock.counters.verifyCalls, 1);
      assert.match(mountedOrders.container.textContent, /Payment confirmed for order ORD-RZP-TEST-101/);
    } finally {
      hook.restore();
      await mountedOrders.unmount();
    }
  });

  it('leaves COD checkout untouched without loading Razorpay script or initializing gateway order', async () => {
    function MockRazorpay() {
      throw new Error('MockRazorpay should never be constructed during COD checkout');
    }

    const codScriptSpy = setupScriptAutoLoad('success', MockRazorpay);
    const codMock = installCheckoutFetchMock();
    const mountedCod = await mountCheckoutWithOrdersRoute('/checkout');
    try {
      const codBtn = mountedCod.container
        .querySelectorAll('button')
        .find((b) => b.textContent.includes('Place COD Order'));
      assert.ok(codBtn, 'Place COD Order button rendered');
      assert.equal(codBtn.disabled, false, 'Place COD Order button should be enabled after validation');
      await React.act(async () => {
        codBtn.click();
        await flushAsyncTicks(35);
      });
      assert.ok(codMock.captured.orderPayload, 'COD POST /orders/ payload should be captured');
      assert.equal(codMock.captured.orderPayload.payment_method, 'cod');
      assert.equal(codMock.counters.paymentCreateCalls, 0);
      assert.equal(codScriptSpy.appendedScripts.length, 0);
      assert.match(mountedCod.container.textContent, /Order Confirmed!/i);
    } finally {
      codScriptSpy.restore();
      await mountedCod.unmount();
    }
  });
});

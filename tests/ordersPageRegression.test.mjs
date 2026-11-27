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

const ORDER_1_ID = '11111111-aaaa-4111-8111-111111111111';
const ORDER_2_ID = '22222222-bbbb-4222-8222-222222222222';

function makeMockOrderSummary(id, orderNumber, overrides = {}) {
  return {
    id,
    order_number: orderNumber,
    order_status: 'confirmed',
    payment_status: 'paid',
    payment_method: 'razorpay',
    subtotal: '250.00',
    shipping_charge: '50.00',
    discount_amount: '0.00',
    total_amount: '300.00',
    coupon_code: null,
    store_id: 1,
    store_name: 'Main Store',
    item_count: 2,
    // Note: items is undefined in order list response from DRF OrderSummarySerializer!
    items: undefined,
    shipping_address_snapshot: {
      full_name: 'Test Customer',
      address_line_1: '123 Sweet Lane',
      city: 'Chitradurga',
      state: 'Karnataka',
      pincode: '577501',
    },
    confirmed_at: '2026-11-17T10:00:00Z',
    shipped_at: null,
    delivered_at: null,
    cancelled_at: null,
    created_at: '2026-11-17T09:30:00Z',
    updated_at: '2026-11-17T10:00:00Z',
    ...overrides,
  };
}

describe('CHOCOCANDY Orders Page — Resilience & Regression Test Suite', () => {
  let viteServer;
  let React;
  let createRoot;
  let MemoryRouter;
  let apiModule;
  let contextModule;
  let pagesModule;
  let env;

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
    ({ MemoryRouter } = await viteServer.ssrLoadModule('react-router-dom'));
    apiModule = await viteServer.ssrLoadModule('/src/services/api/index.ts');
    contextModule = await viteServer.ssrLoadModule('/src/context/index.ts');
    pagesModule = await viteServer.ssrLoadModule('/src/pages/index.ts');
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  beforeEach(() => {
    env.localStorage.clear();
    env.document.body.textContent = '';
    apiModule.tokenStore.clearTokens();
    apiModule.resetApiClientCache();
  });

  async function mountOrdersPage(initialEntry = '/orders') {
    const container = env.document.createElement('div');
    env.document.body.appendChild(container);

    const store = apiModule.createTokenStore();
    store.setTokens({ access: 'mock-access', refresh: 'mock-refresh' });
    const client = apiModule.getApiClient();
    const transport = apiModule.createAuthTransport(() => client, store);

    let root;
    await React.act(async () => {
      root = createRoot(container);
      root.render(
        React.createElement(
          MemoryRouter,
          { initialEntries: [initialEntry] },
          React.createElement(
            contextModule.AuthProvider,
            { transport, tokenStore: store },
            React.createElement(pagesModule.OrdersPage, null),
          ),
        ),
      );
      await flushAsyncTicks();
    });

    return {
      container,
      async unmount() {
        await React.act(async () => {
          root.unmount();
        });
        container.remove();
      },
    };
  }

  // -------------------------------------------------------------------------
  // Scenario 1: Customer with multiple orders
  // -------------------------------------------------------------------------
  it('Scenario 1: renders multiple orders without throwing TypeError on order.items.length', async () => {
    const order1 = makeMockOrderSummary(ORDER_1_ID, 'ORD-001', { item_count: 3 });
    const order2 = makeMockOrderSummary(ORDER_2_ID, 'ORD-002', { item_count: 1 });

    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.includes('/orders/')) {
        return jsonResponse({
          count: 2,
          total_pages: 1,
          results: [order1, order2],
        });
      }
      return jsonResponse({});
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    const text = container.textContent;
    assert.ok(text.includes('ORD-001'), 'ORD-001 rendered');
    assert.ok(text.includes('ORD-002'), 'ORD-002 rendered');
    assert.ok(text.includes('3 line items'), 'Safely renders line items count from item_count');
    assert.ok(text.includes('1 line item'), 'Safely handles singular line item count');
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 2: Customer with no orders (empty state)
  // -------------------------------------------------------------------------
  it('Scenario 2: renders empty orders state with start shopping button when no orders exist', async () => {
    globalThis.fetch = async () => {
      return jsonResponse({ count: 0, total_pages: 1, results: [] });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    const text = container.textContent;
    assert.ok(text.includes('No orders found'), 'Displays empty state title');
    assert.ok(text.includes('Start Shopping'), 'Includes Start Shopping link');
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 3: Customer with one order
  // -------------------------------------------------------------------------
  it('Scenario 3: renders a single order with correct status pills and monetary totals', async () => {
    const singleOrder = makeMockOrderSummary(ORDER_1_ID, 'ORD-SINGLE-99', {
      order_status: 'delivered',
      payment_status: 'paid',
      total_amount: '450.00',
    });

    globalThis.fetch = async () => {
      return jsonResponse({ count: 1, total_pages: 1, results: [singleOrder] });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('ORD-SINGLE-99'));
    assert.ok(container.textContent.includes('delivered'));
    assert.ok(container.textContent.includes('450.00'));
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 4: Order with missing optional fields
  // -------------------------------------------------------------------------
  it('Scenario 4: handles order with null optional fields without crashing', async () => {
    const sparseOrder = {
      id: ORDER_1_ID,
      order_number: 'ORD-SPARSE',
      order_status: null,
      payment_status: null,
      payment_method: null,
      subtotal: null,
      shipping_charge: null,
      discount_amount: null,
      total_amount: null,
      coupon_code: null,
      store_id: null,
      store_name: null,
      item_count: undefined,
      items: undefined,
      shipping_address_snapshot: null,
      created_at: null,
    };

    globalThis.fetch = async () => {
      return jsonResponse({ count: 1, total_pages: 1, results: [sparseOrder] });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    // Verify it rendered cleanly without crashing
    assert.ok(container.textContent.includes('ORD-SPARSE'));
    assert.ok(container.textContent.includes('0 line items'));
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 5: Failed order-list API request (error state & retry)
  // -------------------------------------------------------------------------
  it('Scenario 5: displays error state with retry button on failed order-list request', async () => {
    let callCount = 0;
    globalThis.fetch = async () => {
      callCount += 1;
      if (callCount === 1) {
        return jsonResponse(
          { success: false, error: { message: 'Database connection failed', status_code: 500 } },
          500,
        );
      }
      return jsonResponse({
        count: 1,
        total_pages: 1,
        results: [makeMockOrderSummary(ORDER_1_ID, 'ORD-RETRY-SUCCESS')],
      });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('Unable to Load Orders'));
    assert.ok(container.textContent.includes('Database connection failed'));

    // Click retry button
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Try Again'),
    );
    assert.ok(retryBtn, 'Try Again button is present');

    await React.act(async () => {
      retryBtn.click();
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('ORD-RETRY-SUCCESS'), 'Order list recovers after retry');
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 6: Failed order-status API request (isolated status unavailable state)
  // -------------------------------------------------------------------------
  it('Scenario 6: displays isolated status unavailable state with retry when order status API fails', async () => {
    const order = makeMockOrderSummary(ORDER_1_ID, 'ORD-STATUS-FAIL');

    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.endsWith('/status/')) {
        return jsonResponse(
          { success: false, error: { message: 'Live status service temporarily unavailable', status_code: 503 } },
          503,
        );
      }
      return jsonResponse({ count: 1, total_pages: 1, results: [order] });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    // Click Check Status
    const checkStatusBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Check Status'),
    );
    assert.ok(checkStatusBtn, 'Check Status button is present');

    await React.act(async () => {
      checkStatusBtn.click();
      await flushAsyncTicks();
    });

    // Page must remain intact, and isolated warning is rendered
    assert.ok(container.textContent.includes('ORD-STATUS-FAIL'), 'Order page did NOT crash');
    assert.ok(container.textContent.includes('Live status unavailable'), 'Shows unavailable warning');
    assert.ok(container.textContent.includes('Retry Status'), 'Shows individual Retry Status button');
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 7: Invalid order identifier (400 Bad Request handling)
  // -------------------------------------------------------------------------
  it('Scenario 7: handles 400 Bad Request on invalid order identifier without page crash', async () => {
    const order = makeMockOrderSummary(ORDER_1_ID, 'ORD-BAD-ID');

    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.endsWith('/status/')) {
        return jsonResponse(
          {
            success: false,
            error: {
              code: 'validation_error',
              message: 'Invalid order identifier. Must be a valid UUID.',
              status_code: 400,
            },
          },
          400,
        );
      }
      return jsonResponse({ count: 1, total_pages: 1, results: [order] });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    const checkStatusBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Check Status'),
    );

    await React.act(async () => {
      checkStatusBtn.click();
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('ORD-BAD-ID'), 'Page intact');
    assert.ok(container.textContent.includes('Invalid order identifier'), 'Displays clean 400 validation error');
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 8: Unauthorized order access (404/403 handled gracefully)
  // -------------------------------------------------------------------------
  it('Scenario 8: handles 404/403 unauthorized order access gracefully', async () => {
    const order = makeMockOrderSummary(ORDER_1_ID, 'ORD-UNAUTH-ORDER');

    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.endsWith('/status/')) {
        return jsonResponse(
          { success: false, error: { message: 'Order not found.', status_code: 404 } },
          404,
        );
      }
      return jsonResponse({ count: 1, total_pages: 1, results: [order] });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    const checkStatusBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Check Status'),
    );

    await React.act(async () => {
      checkStatusBtn.click();
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('ORD-UNAUTH-ORDER'));
    assert.ok(container.textContent.includes('Order not found.'));
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 9: Expired authentication session (401 error state)
  // -------------------------------------------------------------------------
  it('Scenario 9: displays authentication required state with login button when session is expired (401)', async () => {
    globalThis.fetch = async () => {
      return jsonResponse(
        { success: false, error: { message: 'Given token not valid for any token type', status_code: 401 } },
        401,
      );
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('Authentication Required'), 'Shows State 5 title');
    assert.ok(container.textContent.includes('Sign In Again'), 'Shows Sign In button');
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 10: Network interruption (fetch throws)
  // -------------------------------------------------------------------------
  it('Scenario 10: handles network interruption without throwing unhandled exceptions', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('Unable to Load Orders'));
    assert.ok(container.textContent.includes('Try Again'));
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 11: Successful order-status retrieval
  // -------------------------------------------------------------------------
  it('Scenario 11: successfully retrieves live order status and displays tracker with delivery estimate', async () => {
    const order = makeMockOrderSummary(ORDER_1_ID, 'ORD-LIVE-SUCCESS');

    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.endsWith('/status/')) {
        return jsonResponse({
          id: ORDER_1_ID,
          order_number: 'ORD-LIVE-SUCCESS',
          order_status: 'shipped',
          payment_status: 'paid',
          payment_method: 'razorpay',
          is_cancellable: false,
          delivery_estimate: '20-30 minutes',
          store_name: 'Downtown Chitradurga Hub',
          created_at: '2026-11-17T09:30:00Z',
          updated_at: '2026-11-17T10:15:00Z',
        });
      }
      return jsonResponse({ count: 1, total_pages: 1, results: [order] });
    };

    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });

    const checkStatusBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Check Status'),
    );

    await React.act(async () => {
      checkStatusBtn.click();
      await flushAsyncTicks();
    });

    assert.ok(container.textContent.includes('Live Tracker:'), 'Live tracker displayed');
    assert.ok(container.textContent.includes('shipped'), 'Status updated to shipped');
    assert.ok(container.textContent.includes('20-30 minutes'), 'Delivery estimate displayed');
    assert.ok(container.textContent.includes('Downtown Chitradurga Hub'), 'Fulfilled store displayed');
    await unmount();
  });

  // -------------------------------------------------------------------------
  // Scenario 12: Refreshing / re-mounting the Orders page directly
  // -------------------------------------------------------------------------
  it('Scenario 12: page refreshes and re-mounts directly with zero blank screen or uncaught exception', async () => {
    const order = makeMockOrderSummary(ORDER_1_ID, 'ORD-REMOUNT-12');

    globalThis.fetch = async () => {
      return jsonResponse({ count: 1, total_pages: 1, results: [order] });
    };

    // First mount
    const { container, unmount } = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });
    assert.ok(container.textContent.includes('ORD-REMOUNT-12'));
    await unmount();

    // Second mount (simulating page reload / route re-visit)
    const secondMount = await mountOrdersPage();
    await React.act(async () => {
      await flushAsyncTicks();
    });
    assert.ok(secondMount.container.textContent.includes('ORD-REMOUNT-12'));
    assert.ok(!secondMount.container.textContent.includes('Cannot read properties of undefined'));
    await secondMount.unmount();
  });
});

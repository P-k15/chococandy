import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  flushAsyncTicks,
  installTestDomEnvironment,
  setNativeInputValue,
  submitFormElement,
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
const SAMPLE_WISHLIST_ITEM_UUID = '33333333-3333-4333-8333-333333333333';
const SAMPLE_ADDRESS_UUID = '44444444-4444-4444-8444-444444444444';
const SAMPLE_ORDER_UUID = '55555555-5555-4555-8555-555555555555';

function makeApiProduct(overrides = {}) {
  return {
    id: SAMPLE_PRODUCT_UUID,
    external_id: 175,
    name: 'Lavender Scented Tea Light Candles (Pack of 10)',
    slug: 'lavender-scented-tea-light-candles-pack-of-10',
    sku: '1168',
    category: {
      id: 56,
      name: 'Deepa/Diya',
      slug: 'deepa-diya',
      image_url: null,
      resolved_image_url: null,
      display_order: 35,
    },
    price: '49.00',
    original_price: '99.00',
    discount_percent: 51,
    stock_quantity: 5,
    rating_average: '4.5',
    rating_count: 12,
    delivery_estimate: 'within 1 Hour delivery',
    is_featured: true,
    is_available: true,
    is_active: true,
    primary_image: {
      id: 'img-1',
      image_url: '/assets/images/products/6ae9ebaed5cf2.jpeg',
      resolved_image_url: 'http://127.0.0.1:8000/assets/images/products/6ae9ebaed5cf2.jpeg',
      alt_text: 'Lavender Tea Lights',
      display_order: 0,
      is_primary: true,
    },
    short_description: 'Long-burning lavender aroma tea light candles.',
    description: 'Pack of 10 paraffin tea light candles\nIdeal for Diwali and celebration decor',
    images: [],
    specifications: [
      { id: 'spec-1', name: 'Burn Time', value: '3.5 Hours', display_order: 0 },
    ],
    created_at: '2026-11-10T10:00:00Z',
    updated_at: '2026-11-10T10:00:00Z',
    ...overrides,
  };
}

function makeCartProductSummary(overrides = {}) {
  return {
    id: SAMPLE_PRODUCT_UUID,
    external_id: 175,
    name: 'Lavender Scented Tea Light Candles (Pack of 10)',
    slug: 'lavender-scented-tea-light-candles-pack-of-10',
    sku: '1168',
    category: { id: 56, name: 'Deepa/Diya', slug: 'deepa-diya' },
    price: '49.00',
    original_price: '99.00',
    stock_quantity: 5,
    is_available: true,
    is_active: true,
    primary_image: {
      id: 'img-1',
      image_url: '/assets/images/products/6ae9ebaed5cf2.jpeg',
      resolved_image_url: 'http://127.0.0.1:8000/assets/images/products/6ae9ebaed5cf2.jpeg',
      alt_text: 'Lavender Tea Lights',
      display_order: 0,
      is_primary: true,
    },
    ...overrides,
  };
}

function makeCartPayload(items = [], coupon = null) {
  const subtotalNum = items.reduce(
    (sum, item) => sum + Number.parseFloat(item.unit_price) * item.quantity,
    0,
  );
  const shippingNum = items.length > 0 ? 50 : 0;
  const discountNum = items.length > 0 && coupon ? 10 : 0;
  const grandTotalNum = Math.max(0, subtotalNum + shippingNum - discountNum);
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: 'cart-uuid-1',
    store: null,
    items,
    coupon,
    summary: {
      item_count: items.length,
      total_quantity: totalQty,
      subtotal: subtotalNum.toFixed(2),
      shipping: shippingNum.toFixed(2),
      discount: discountNum.toFixed(2),
      grand_total: grandTotalNum.toFixed(2),
      currency: 'INR',
      coupon_valid: true,
      coupon_notice: null,
    },
    created_at: '2026-11-10T10:00:00Z',
    updated_at: '2026-11-10T10:00:00Z',
  };
}

describe('CHOCOCANDY Full-Stack React Integration (Catalog, Store, Cart, Wishlist, Checkout, Orders, Events, Admin)', () => {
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

  async function mountWithEnv(element, store) {
    const container = env.document.createElement('div');
    env.document.body.appendChild(container);
    const client = apiModule.getApiClient();
    const transport = apiModule.createAuthTransport(() => client, store);

    let root;
    await React.act(async () => {
      root = createRoot(container);
      root.render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            contextModule.AuthProvider,
            { transport, tokenStore: store },
            React.createElement(
              contextModule.StoreProvider,
              null,
              React.createElement(
                contextModule.CartProvider,
                null,
                React.createElement(
                  contextModule.WishlistProvider,
                  null,
                  element,
                ),
              ),
            ),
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

  it('fetches paginated DB products with filters and maps specifications & media paths cleanly', async () => {
    const requestedUrls = [];
    globalThis.fetch = async (url) => {
      requestedUrls.push(String(url));
      if (String(url).includes('/categories/')) {
        return jsonResponse({
          count: 1,
          results: [
            {
              id: 56,
              name: 'Deepa/Diya',
              slug: 'deepa-diya',
              description: null,
              image_url: '/assets/images/categories/diya.jpg',
              resolved_image_url: 'http://127.0.0.1:8000/assets/images/categories/diya.jpg',
              parent: null,
              display_order: 35,
              is_active: true,
              product_count: 1,
              created_at: '2026-11-10T10:00:00Z',
              updated_at: '2026-11-10T10:00:00Z',
            },
          ],
        });
      }
      if (String(url).includes('/products/lavender')) {
        return jsonResponse(makeApiProduct());
      }
      return jsonResponse({
        count: 1,
        total_pages: 1,
        page: 1,
        page_size: 20,
        next: null,
        previous: null,
        results: [makeApiProduct()],
      });
    };

    const categories = await apiModule.catalogApi.listCategories();
    assert.equal(categories.length, 1);
    assert.equal(categories[0].imagePath, '/assets/images/categories/diya.jpg');

    const page = await apiModule.catalogApi.listProducts({
      min_price: 20,
      max_price: 100,
      is_available: true,
      ordering: 'price',
      page: 2,
    });
    assert.equal(page.results.length, 1);
    assert.equal(page.results[0].backendId, SAMPLE_PRODUCT_UUID);
    assert.equal(page.results[0].price, 49);
    const listUrl = new URL(requestedUrls[1]);
    assert.equal(listUrl.searchParams.get('min_price'), '20');
    assert.equal(listUrl.searchParams.get('max_price'), '100');
    assert.equal(listUrl.searchParams.get('is_available'), 'true');
    assert.equal(listUrl.searchParams.get('ordering'), 'price');
    assert.equal(listUrl.searchParams.get('page'), '2');

    const detail = await apiModule.catalogApi.getProductDetail('lavender-scented-tea-light-candles-pack-of-10');
    assert.equal(detail.specifications?.length, 1);
    assert.equal(detail.specifications?.[0].name, 'Burn Time');
  });

  it('synchronizes guest cart to backend upon login, applies coupons, and clears state on logout', async () => {
    let serverCartItems = [];
    let appliedCoupon = null;
    apiModule.tokenStore.setTokens({ access: 'acc-1', refresh: 'ref-1' });

    const profile = {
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

    // Pre-seed guest cart before authenticated boot
    env.localStorage.setItem(
      'cocodly_guest_cart_v1',
      JSON.stringify({
        items: [
          {
            cartId: 1,
            backendProductId: SAMPLE_PRODUCT_UUID,
            productId: 175,
            slug: 'lavender-scented-tea-light-candles-pack-of-10',
            name: 'Lavender Scented Tea Light Candles (Pack of 10)',
            imagePath: '/assets/images/products/6ae9ebaed5cf2.jpeg',
            originalImageUrl: 'https://decornxt.com/uploads/products/6ae9ebaed5cf2.jpeg',
            unitPrice: 49,
            originalPrice: 99,
            quantity: 2,
            maxStock: 5,
          },
        ],
      }),
    );

    globalThis.fetch = async (url, init) => {
      const target = String(url);
      if (target.endsWith('/auth/me/')) return jsonResponse(profile);
      if (target.endsWith('/auth/logout/')) return jsonResponse({ message: 'Logout successful.' });
      if (target.endsWith('/stores/')) {
        return jsonResponse({
          count: 1,
          results: [
            {
              id: 3,
              name: 'CHITRADURGA',
              slug: 'chitradurga',
              address: '',
              city: 'Chitradurga',
              state: 'KA',
              pincode: '577501',
              phone_number: null,
              email: null,
              latitude: null,
              longitude: null,
              is_active: true,
              serviceable_pincodes: ['577501'],
              has_serviceable_pincodes: true,
            },
          ],
        });
      }
      if (target.endsWith('/wishlist/')) {
        return jsonResponse({ id: 'w-1', items: [], count: 0 });
      }
      if (target.endsWith('/cart/items/') && init?.method === 'POST') {
        const body = JSON.parse(init.body);
        serverCartItems = [
          {
            id: SAMPLE_CART_ITEM_UUID,
            product: makeCartProductSummary(),
            quantity: body.quantity,
            unit_price: '49.00',
            line_total: (49 * body.quantity).toFixed(2),
            is_available_for_purchase: true,
            created_at: '2026-11-10T10:00:00Z',
            updated_at: '2026-11-10T10:00:00Z',
          },
        ];
        return jsonResponse({ message: 'Added to cart.', cart: makeCartPayload(serverCartItems, appliedCoupon) }, 201);
      }
      if (target.endsWith('/cart/coupon/') && init?.method === 'POST') {
        appliedCoupon = {
          id: 'c-1',
          code: 'SAVE10',
          description: 'Flat ₹10 off',
          discount_type: 'fixed',
          discount_value: '10.00',
          minimum_cart_value: '50.00',
          maximum_discount_amount: null,
        };
        return jsonResponse({ message: 'Coupon SAVE10 applied.', cart: makeCartPayload(serverCartItems, appliedCoupon) });
      }
      if (target.endsWith('/cart/')) {
        return jsonResponse(makeCartPayload(serverCartItems, appliedCoupon));
      }
      return jsonResponse({ detail: `Unhandled ${target}` }, 404);
    };

    let latestCartCtx;
    let latestAuthCtx;
    function Probe() {
      latestCartCtx = contextModule.useCart();
      latestAuthCtx = contextModule.useAuth();
      return React.createElement('div', null, `count:${latestCartCtx.cartCount};total:${latestCartCtx.summary.grandTotal}`);
    }

    const mounted = await mountWithEnv(React.createElement(Probe), apiModule.tokenStore);
    assert.equal(latestCartCtx.cartCount, 2);
    assert.equal(latestCartCtx.summary.subtotal, 98);
    assert.equal(latestCartCtx.summary.shipping, 50);
    assert.equal(latestCartCtx.summary.grandTotal, 148);
    assert.equal(env.localStorage.getItem('cocodly_guest_cart_v1'), null);

    let couponRes;
    await React.act(async () => {
      couponRes = await latestCartCtx.applyCoupon('SAVE10');
      await flushAsyncTicks();
    });
    assert.equal(couponRes.success, true);
    assert.equal(latestCartCtx.summary.discount, 10);
    assert.equal(latestCartCtx.summary.grandTotal, 138);

    await React.act(async () => {
      await latestAuthCtx.logout();
      await flushAsyncTicks();
    });
    assert.equal(latestCartCtx.cartCount, 0);

    await mounted.unmount();
  });

  it('requires authentication for wishlist actions and moves wishlist items to cart cleanly', async () => {
    let serverWishlist = [
      {
        id: SAMPLE_WISHLIST_ITEM_UUID,
        product: makeCartProductSummary(),
        created_at: '2026-11-10T10:00:00Z',
      },
    ];
    let movedToCartCalled = false;

    globalThis.fetch = async (url, init) => {
      const target = String(url);
      if (target.endsWith('/auth/me/')) {
        return jsonResponse({
          id: 101,
          email: 'asha@example.com',
          first_name: 'Asha',
          last_name: 'Rao',
          phone_number: '9876543210',
          date_of_birth: null,
          profile_picture: null,
          role: 'customer',
          date_joined: '2026-11-10T10:00:00Z',
        });
      }
      if (target.endsWith('/stores/')) return jsonResponse({ count: 0, results: [] });
      if (target.endsWith('/cart/')) return jsonResponse(makeCartPayload([]));
      if (target.endsWith('/wishlist/')) {
        return jsonResponse({ id: 'w-1', items: serverWishlist, count: serverWishlist.length });
      }
      if (target.endsWith(`/wishlist/items/${SAMPLE_WISHLIST_ITEM_UUID}/move-to-cart/`) && init?.method === 'POST') {
        movedToCartCalled = true;
        serverWishlist = [];
        const cartItem = {
          id: SAMPLE_CART_ITEM_UUID,
          product: makeCartProductSummary(),
          quantity: 1,
          unit_price: '49.00',
          line_total: '49.00',
          is_available_for_purchase: true,
          created_at: '2026-11-10T10:00:00Z',
          updated_at: '2026-11-10T10:00:00Z',
        };
        return jsonResponse({
          message: 'Moved item to cart.',
          cart: makeCartPayload([cartItem]),
          wishlist_count: 0,
        });
      }
      return jsonResponse({ detail: `Unhandled ${target}` }, 404);
    };

    // Unauthenticated probe
    let wlCtx;
    function UnauthProbe() {
      wlCtx = contextModule.useWishlist();
      return React.createElement('div', null, 'probe');
    }
    const m1 = await mountWithEnv(React.createElement(UnauthProbe), apiModule.tokenStore);
    const guestToggle = await wlCtx.toggleWishlist(SAMPLE_PRODUCT_UUID);
    assert.equal(guestToggle.success, false);
    assert.equal(guestToggle.requiresAuth, true);
    await m1.unmount();

    // Authenticated probe with move-to-cart
    apiModule.resetApiClientCache();
    apiModule.tokenStore.setTokens({ access: 'acc-2', refresh: 'ref-2' });
    let cartCtx;
    function AuthProbe() {
      wlCtx = contextModule.useWishlist();
      cartCtx = contextModule.useCart();
      return React.createElement('div', null, `wl:${wlCtx.wishlistCount};cart:${cartCtx.cartCount}`);
    }
    const m2 = await mountWithEnv(React.createElement(AuthProbe), apiModule.tokenStore);
    assert.equal(wlCtx.wishlistCount, 1);

    let moveRes;
    await React.act(async () => {
      moveRes = await wlCtx.moveToCart(SAMPLE_WISHLIST_ITEM_UUID, 1);
      await flushAsyncTicks();
    });
    assert.equal(movedToCartCalled, true);
    assert.equal(moveRes.success, true);
    assert.equal(wlCtx.wishlistCount, 0);
    assert.equal(cartCtx.cartCount, 1);

    await m2.unmount();
  });

  it('handles checkout validation, Razorpay 503 unavailable honesty, Events submission, and Staff-only AdminOverview guard', async () => {
    apiModule.tokenStore.setTokens({ access: 'acc-3', refresh: 'ref-3' });
    let capturedOrderPayload = null;
    let capturedInquiryPayload = null;

    globalThis.fetch = async (url, init) => {
      const target = String(url);
      if (target.endsWith('/auth/me/')) {
        return jsonResponse({
          id: 101,
          email: 'asha@example.com',
          first_name: 'Asha',
          last_name: 'Rao',
          phone_number: '9876543210',
          date_of_birth: null,
          profile_picture: null,
          role: 'customer',
          date_joined: '2026-11-10T10:00:00Z',
        });
      }
      if (target.endsWith('/stores/')) return jsonResponse({ count: 0, results: [] });
      if (target.endsWith('/wishlist/')) return jsonResponse({ id: 'w-1', items: [], count: 0 });
      if (target.endsWith('/cart/')) {
        return jsonResponse(
          makeCartPayload([
            {
              id: SAMPLE_CART_ITEM_UUID,
              product: makeCartProductSummary(),
              quantity: 1,
              unit_price: '49.00',
              line_total: '49.00',
              is_available_for_purchase: true,
              created_at: '2026-11-10T10:00:00Z',
              updated_at: '2026-11-10T10:00:00Z',
            },
          ]),
        );
      }
      if (target.endsWith('/addresses/')) {
        return jsonResponse([
          {
            id: SAMPLE_ADDRESS_UUID,
            full_name: 'Asha Rao',
            phone_number: '9876543210',
            address_line_1: '12 Residency Road',
            address_line_2: null,
            landmark: null,
            city: 'Chitradurga',
            state: 'Karnataka',
            pincode: '577501',
            address_type: 'home',
            is_default: true,
            created_at: '2026-11-10T10:00:00Z',
            updated_at: '2026-11-10T10:00:00Z',
          },
        ]);
      }
      if (target.endsWith('/checkout/validate/')) {
        return jsonResponse({
          valid: true,
          shipping_address: { address_id: SAMPLE_ADDRESS_UUID, pincode: '577501' },
          billing_address: { address_id: SAMPLE_ADDRESS_UUID, pincode: '577501' },
          store: { id: 3, name: 'CHITRADURGA', slug: 'chitradurga', city: '', state: '', pincode: null },
          pincode_serviceable: true,
          coupon: null,
          items: [],
          summary: {
            item_count: 1,
            total_quantity: 1,
            subtotal: '49.00',
            shipping_charge: '50.00',
            discount_amount: '0.00',
            total_amount: '99.00',
            currency: 'INR',
          },
        });
      }
      if (target.endsWith('/orders/') && init?.method === 'POST') {
        capturedOrderPayload = JSON.parse(init.body);
        return jsonResponse(
          {
            id: SAMPLE_ORDER_UUID,
            order_number: 'ORD-TEST-001',
            order_status: 'pending',
            payment_status: 'pending',
            payment_method: 'razorpay',
            subtotal: '49.00',
            shipping_charge: '50.00',
            discount_amount: '0.00',
            total_amount: '99.00',
            coupon_code: null,
            shipping_address_snapshot: { pincode: '577501' },
            billing_address_snapshot: { pincode: '577501' },
            notes: null,
            items: [],
            created_at: '2026-11-10T10:00:00Z',
            updated_at: '2026-11-10T10:00:00Z',
          },
          201,
        );
      }
      if (target.endsWith(`/orders/${SAMPLE_ORDER_UUID}/payment/create/`)) {
        return jsonResponse(
          {
            success: false,
            error: {
              code: 'gateway_not_configured',
              message: 'Razorpay test credentials are not configured on the server.',
              status_code: 503,
            },
          },
          503,
        );
      }
      if (target.includes('/events/inquiries/') && init?.method === 'POST') {
        capturedInquiryPayload = JSON.parse(init.body);
        return jsonResponse(
          {
            message: 'Thank you! Received.',
            inquiry: {
              id: 'inq-1',
              event_type: capturedInquiryPayload.event_type,
              event_type_display: 'Birthday',
              customer_name: capturedInquiryPayload.customer_name,
              email: capturedInquiryPayload.email,
              phone_number: capturedInquiryPayload.phone_number,
              store_id: null,
              store: null,
              event_date: null,
              guest_count: 35,
              message: capturedInquiryPayload.message,
              inquiry_status: 'new',
              inquiry_status_display: 'New',
              created_at: '2026-11-10T10:00:00Z',
              updated_at: '2026-11-10T10:00:00Z',
            },
          },
          201,
        );
      }
      if (target.includes('/events/inquiries/')) {
        return jsonResponse({ count: 0, total_pages: 1, page: 1, page_size: 10, next: null, previous: null, results: [] });
      }
      return jsonResponse({ detail: `Unhandled ${target}` }, 404);
    };

    // 1. CheckoutPage renders & creates pending Razorpay order showing 503 unavailable honestly
    const mCheckout = await mountWithEnv(
      React.createElement(pagesModule.CheckoutPage),
      apiModule.tokenStore,
    );

    const razorpayRadio = mCheckout.container
      .querySelectorAll('input')
      .find((el) => el.getAttribute('type') === 'radio' && el.value === 'razorpay');
    assert.ok(razorpayRadio);
    await React.act(async () => {
      razorpayRadio.click();
      await flushAsyncTicks();
    });

    const placeBtn = mCheckout.container
      .querySelectorAll('button')
      .find((b) => b.textContent.includes('Proceed to Payment'));
    assert.ok(placeBtn);
    await React.act(async () => {
      placeBtn.click();
      await flushAsyncTicks();
    });

    assert.equal(capturedOrderPayload?.payment_method, 'razorpay');
    assert.ok(capturedOrderPayload?.idempotency_key?.startsWith('chk-'));
    assert.match(mCheckout.container.textContent, /Razorpay test credentials are not configured on the server/i);
    assert.match(mCheckout.container.textContent, /Pending\/Unpaid/i);
    await mCheckout.unmount();

    // 2. EventsPage submits inquiry cleanly
    const mEvents = await mountWithEnv(
      React.createElement(pagesModule.EventsPage),
      apiModule.tokenStore,
    );
    await React.act(async () => {
      const guestInput = env.document.getElementById('eventGuestCount');
      setNativeInputValue(guestInput, '35');
    });
    await React.act(async () => {
      submitFormElement(mEvents.container.querySelector('form'));
      await flushAsyncTicks();
    });
    assert.equal(capturedInquiryPayload?.guest_count, 35);
    assert.equal(capturedInquiryPayload?.customer_name, 'Asha Rao');
    await mEvents.unmount();

    // 3. Customer visiting AdminOverviewPage sees Staff Access Required guard
    const mAdmin = await mountWithEnv(
      React.createElement(pagesModule.AdminOverviewPage),
      apiModule.tokenStore,
    );
    assert.match(mAdmin.container.textContent, /Staff Access Required/i);
    await mAdmin.unmount();
  });
});

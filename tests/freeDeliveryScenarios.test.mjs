import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  installTestDomEnvironment,
} from './helpers/domShim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const require = createRequire(path.join(projectRoot, 'package.json'));
const { createServer } = require('vite');

describe('CHOCOCANDY Free Delivery on Orders Above ₹399 Scenarios', () => {
  let viteServer;
  let env;
  let storesModule;
  let cartServiceModule;
  let apiCartModule;

  before(async () => {
    env = installTestDomEnvironment();
    viteServer = await createServer({
      root: projectRoot,
      server: { middlewareMode: true, hmr: false },
      ssr: {
        resolve: { conditions: ['import', 'module', 'default'], externalConditions: ['import', 'node'] },
      },
      appType: 'custom',
      logLevel: 'silent',
    });

    storesModule = await viteServer.ssrLoadModule('/src/data/stores.ts');
    cartServiceModule = await viteServer.ssrLoadModule('/src/services/cartService.ts');
    apiCartModule = await viteServer.ssrLoadModule('/src/services/api/cart.ts');
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  beforeEach(() => {
    if (env && env.localStorage) {
      env.localStorage.clear();
    }
  });

  it('exports FREE_DELIVERY_THRESHOLD as 399 in stores data module', () => {
    assert.strictEqual(storesModule.FREE_DELIVERY_THRESHOLD, 399);
    assert.strictEqual(storesModule.DEFAULT_SHIPPING_FEE, 50);
  });

  it('calculates shipping fee strictly according to subtotal > 399 threshold rule', () => {
    const { calculateShippingFee } = cartServiceModule;

    // 0 lines in cart -> shipping is 0
    assert.strictEqual(calculateShippingFee(0, 0), 0);
    assert.strictEqual(calculateShippingFee(500, 0), 0);

    // Orders <= 399 incur default shipping fee of 50
    assert.strictEqual(calculateShippingFee(1, 1), 50);
    assert.strictEqual(calculateShippingFee(100, 1), 50);
    assert.strictEqual(calculateShippingFee(350, 1), 50);
    assert.strictEqual(calculateShippingFee(399, 1), 50);
    assert.strictEqual(calculateShippingFee(399, 5), 50);

    // Orders > 399 qualify for free delivery (0 shipping)
    assert.strictEqual(calculateShippingFee(399.01, 1), 0);
    assert.strictEqual(calculateShippingFee(400, 1), 0);
    assert.strictEqual(calculateShippingFee(400, 2), 0);
    assert.strictEqual(calculateShippingFee(500, 3), 0);
    assert.strictEqual(calculateShippingFee(999, 1), 0);
  });

  it('computes summary with exact free delivery thresholds and coupon interactions', () => {
    const { computeSummary } = cartServiceModule;

    const makeItem = (id, unitPrice, quantity) => ({
      cartId: id,
      productId: id,
      slug: `item-${id}`,
      name: `Item ${id}`,
      imagePath: null,
      originalImageUrl: null,
      unitPrice,
      originalPrice: null,
      quantity,
      maxStock: null,
    });

    // Case 1: Empty cart -> 0 subtotal, 0 shipping, isFreeDelivery false
    const emptySummary = computeSummary([], null);
    assert.strictEqual(emptySummary.subtotal, 0);
    assert.strictEqual(emptySummary.shipping, 0);
    assert.strictEqual(emptySummary.grandTotal, 0);
    assert.strictEqual(emptySummary.isFreeDelivery, false);

    // Case 2: Subtotal = 399.00 -> shipping 50, grandTotal 449, isFreeDelivery false
    const at399Summary = computeSummary([makeItem(1, 399, 1)], null);
    assert.strictEqual(at399Summary.subtotal, 399);
    assert.strictEqual(at399Summary.shipping, 50);
    assert.strictEqual(at399Summary.grandTotal, 449);
    assert.strictEqual(at399Summary.isFreeDelivery, false);

    // Case 3: Subtotal = 400.00 -> shipping 0, grandTotal 400, isFreeDelivery true
    const at400Summary = computeSummary([makeItem(1, 400, 1)], null);
    assert.strictEqual(at400Summary.subtotal, 400);
    assert.strictEqual(at400Summary.shipping, 0);
    assert.strictEqual(at400Summary.grandTotal, 400);
    assert.strictEqual(at400Summary.isFreeDelivery, true);

    // Case 4: Subtotal = 400.00 with ₹60 coupon discount -> subtotal 400, discount 60, shipping 0, grandTotal 340, isFreeDelivery true
    const couponState = {
      code: 'CHOCO60',
      description: '₹60 off',
      discountAmount: 60,
    };
    const at400WithCoupon = computeSummary([makeItem(1, 400, 1)], couponState);
    assert.strictEqual(at400WithCoupon.subtotal, 400);
    assert.strictEqual(at400WithCoupon.discount, 60);
    assert.strictEqual(at400WithCoupon.shipping, 0);
    assert.strictEqual(at400WithCoupon.grandTotal, 340);
    assert.strictEqual(at400WithCoupon.isFreeDelivery, true);
  });

  it('updates shipping dynamically in cartService when quantity crosses ₹399 threshold back and forth', () => {
    const { cartService } = cartServiceModule;

    // Start clean
    cartService.clearCart();
    let state = cartService.getCartState();
    assert.strictEqual(state.summary.subtotal, 0);
    assert.strictEqual(state.summary.shipping, 0);
    assert.strictEqual(state.summary.isFreeDelivery, false);

    // Product 20 price = 29. Adding 13 units = 13 * 29 = 377 (<= 399)
    let res = cartService.addToCart(20, 13);
    assert.strictEqual(res.success, true);
    state = cartService.getCartState();
    assert.strictEqual(state.summary.subtotal, 377);
    assert.strictEqual(state.summary.shipping, 50);
    assert.strictEqual(state.summary.grandTotal, 427);
    assert.strictEqual(state.summary.isFreeDelivery, false);

    // Update quantity to 14 units = 14 * 29 = 406 (> 399 -> Unlocks free delivery!)
    const cartItemId = state.items[0].cartId;
    res = cartService.updateCartQuantity(cartItemId, 14);
    assert.strictEqual(res.success, true);
    state = cartService.getCartState();
    assert.strictEqual(state.summary.subtotal, 406);
    assert.strictEqual(state.summary.shipping, 0);
    assert.strictEqual(state.summary.grandTotal, 406);
    assert.strictEqual(state.summary.isFreeDelivery, true);

    // Decrease quantity back to 13 units = 377 (Restores ₹50 shipping fee)
    res = cartService.updateCartQuantity(cartItemId, 13);
    assert.strictEqual(res.success, true);
    state = cartService.getCartState();
    assert.strictEqual(state.summary.subtotal, 377);
    assert.strictEqual(state.summary.shipping, 50);
    assert.strictEqual(state.summary.grandTotal, 427);
    assert.strictEqual(state.summary.isFreeDelivery, false);
  });

  it('maps backend cart API responses faithfully to frontend state with free delivery metadata', () => {
    const { mapApiCartToState } = apiCartModule;

    const mockApiResponse = {
      id: 'cart-1234',
      user: 1,
      store: 3,
      items: [
        {
          id: 'item-1',
          product: {
            id: 'p-1',
            name: 'Truffle Box',
            slug: 'truffle-box',
            price: '450.00',
            original_price: '500.00',
            stock_quantity: 5,
            is_available: true,
            category: { id: 1, name: 'Chocolates', slug: 'chocolates' },
            images: [],
          },
          quantity: 1,
          line_subtotal: '450.00',
          created_at: '2026-11-28T10:00:00Z',
          updated_at: '2026-11-28T10:00:00Z',
        },
      ],
      coupon: null,
      summary: {
        subtotal: '450.00',
        discount: '0.00',
        shipping: '0.00',
        grand_total: '450.00',
        item_count: 1,
        total_quantity: 1,
        coupon_notice: null,
        free_delivery_threshold: '399.00',
        is_free_delivery: true,
      },
      updated_at: '2026-11-28T10:00:00Z',
    };

    const state = mapApiCartToState(mockApiResponse);
    assert.strictEqual(state.summary.subtotal, 450);
    assert.strictEqual(state.summary.shipping, 0);
    assert.strictEqual(state.summary.grandTotal, 450);
    assert.strictEqual(state.summary.isFreeDelivery, true);
    assert.strictEqual(state.items.length, 1);
  });
});

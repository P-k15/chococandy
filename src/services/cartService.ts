import { DEFAULT_SHIPPING_FEE, FREE_DELIVERY_THRESHOLD } from '@/data';
import type { CartApiResponse, CartItem, CartState, CartSummary, CouponState } from '@/types';
import { productService } from './productService';
import { getDefaultStorage, readJsonStorage, writeJsonStorage, type StorageAdapter } from './storage';

export const CART_STORAGE_KEY = 'decornxt_cart_v1';

export function calculateShippingFee(subtotal: number, lineCount: number): number {
  if (lineCount <= 0) return 0;
  return subtotal > FREE_DELIVERY_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE;
}

interface StoredCartData {
  readonly items: readonly CartItem[];
  readonly appliedCoupon: CouponState | null;
}

const EMPTY_STORED_CART: StoredCartData = {
  items: [],
  appliedCoupon: null,
};

export function computeSummary(
  items: readonly CartItem[],
  appliedCoupon: CouponState | null,
): CartSummary {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const shipping = calculateShippingFee(subtotal, items.length);
  const rawDiscount = items.length > 0 && appliedCoupon ? appliedCoupon.discountAmount : 0;
  const discount = Math.min(subtotal, Math.max(0, rawDiscount));
  const grandTotal = Math.max(0, subtotal + shipping - discount);

  return {
    subtotal,
    shipping,
    discount,
    grandTotal,
    itemCount,
    isFreeDelivery: items.length > 0 && subtotal > FREE_DELIVERY_THRESHOLD,
  };
}

function buildCartState(data: StoredCartData): CartState {
  const appliedCoupon = data.items.length > 0 ? data.appliedCoupon : null;
  return {
    items: data.items,
    appliedCoupon,
    summary: computeSummary(data.items, appliedCoupon),
  };
}

function clampQuantity(quantity: number, maxStock: number | null): number {
  const safeQty = Math.max(1, Math.floor(quantity));
  if (maxStock !== null && maxStock > 0) {
    return Math.min(safeQty, maxStock);
  }
  return safeQty;
}

export function createCartService(storage: StorageAdapter = getDefaultStorage()) {
  const load = (): StoredCartData => readJsonStorage<StoredCartData>(CART_STORAGE_KEY, EMPTY_STORED_CART, storage);
  const save = (data: StoredCartData): CartState => {
    writeJsonStorage(CART_STORAGE_KEY, data, storage);
    return buildCartState(data);
  };

  return {
    getCartState(): CartState {
      return buildCartState(load());
    },

    getCartCount(): number {
      return buildCartState(load()).summary.itemCount;
    },

    addToCart(productId: number, quantity = 1): CartApiResponse {
      if (!Number.isFinite(quantity) || quantity < 1) {
        return { success: false, message: 'Quantity must be at least 1.' };
      }

      const product = productService.getProductById(productId);
      if (!product) {
        return { success: false, message: 'Product not found in catalog.' };
      }
      if (!product.inStock || product.stock === 0) {
        return { success: false, message: 'This product is currently out of stock.' };
      }

      const current = load();
      const existing = current.items.find((item) => item.productId === productId);
      let nextItems: CartItem[];

      if (existing) {
        const nextQty = clampQuantity(existing.quantity + quantity, existing.maxStock);
        nextItems = current.items.map((item) =>
          item.productId === productId ? { ...item, quantity: nextQty } : item,
        );
      } else {
        const nextCartId = current.items.reduce((maxId, item) => Math.max(maxId, item.cartId), 0) + 1;
        const primaryImage = product.images[0];
        const newItem: CartItem = {
          cartId: nextCartId,
          productId,
          slug: product.slug,
          name: product.name,
          imagePath: primaryImage?.localPath ?? null,
          originalImageUrl: primaryImage?.originalUrl ?? null,
          unitPrice: product.price,
          originalPrice: product.originalPrice,
          quantity: clampQuantity(quantity, product.stock),
          maxStock: product.stock,
        };
        nextItems = [...current.items, newItem];
      }

      const state = save({ ...current, items: nextItems });
      return {
        success: true,
        cart_count: state.summary.itemCount,
        message: 'Item added to cart.',
        state,
      };
    },

    updateCartQuantity(cartId: number, quantity: number): CartApiResponse {
      const current = load();
      const target = current.items.find((item) => item.cartId === cartId);
      if (!target) {
        return { success: false, message: 'Cart item not found.' };
      }

      if (!Number.isFinite(quantity) || quantity <= 0) {
        return this.removeFromCart(cartId);
      }

      const clamped = clampQuantity(quantity, target.maxStock);
      const nextItems = current.items.map((item) =>
        item.cartId === cartId ? { ...item, quantity: clamped } : item,
      );
      const state = save({ ...current, items: nextItems });

      return {
        success: true,
        cart_count: state.summary.itemCount,
        message: 'Cart quantity updated.',
        state,
      };
    },

    removeFromCart(cartId: number): CartApiResponse {
      const current = load();
      const exists = current.items.some((item) => item.cartId === cartId);
      if (!exists) {
        return { success: false, message: 'Cart item not found.' };
      }

      const nextItems = current.items.filter((item) => item.cartId !== cartId);
      const nextCoupon = nextItems.length > 0 ? current.appliedCoupon : null;
      const state = save({ items: nextItems, appliedCoupon: nextCoupon });

      return {
        success: true,
        cart_count: state.summary.itemCount,
        message: 'Item removed from cart.',
        state,
      };
    },

    clearCart(): CartState {
      return save(EMPTY_STORED_CART);
    },

    applyCoupon(code: string): CartApiResponse {
      const normalized = code.trim().toUpperCase();
      if (!normalized) {
        return { success: false, message: 'Please enter a coupon code.' };
      }

      const current = load();
      if (current.items.length === 0) {
        return { success: false, message: 'Add items to your cart before applying a coupon.' };
      }

      // Live coupon codes were not publicly exposed in unauthenticated REA captures.
      return {
        success: false,
        message: `Coupon "${normalized}" could not be validated (live /api/coupon.php rules unavailable in offline capture).`,
        cart_count: buildCartState(current).summary.itemCount,
      };
    },

    removeCoupon(): CartApiResponse {
      const current = load();
      const state = save({ ...current, appliedCoupon: null });
      return {
        success: true,
        cart_count: state.summary.itemCount,
        message: 'Coupon removed.',
        state,
      };
    },
  };
}

export const cartService = createCartService();

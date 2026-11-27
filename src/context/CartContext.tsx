import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  cartApi,
  catalogApi,
  isApiError,
  isUuidString,
  type BackendCartState,
} from '@/services/api';
import {
  getDefaultStorage,
  readJsonStorage,
  removeStorageKey,
  writeJsonStorage,
} from '@/services/storage';
import type {
  ApiCouponValidationResponse,
  CartApiResponse,
  CartItem,
  CartState,
  CartSummary,
  CouponState,
  Product,
} from '@/types';
import { useAuth } from './AuthContext';

export const PRIMARY_GUEST_CART_STORAGE_KEY = 'chococandy_guest_cart_v1';
export const LEGACY_GUEST_CART_STORAGE_KEY = 'cocodly_guest_cart_v1';
export const GUEST_CART_STORAGE_KEY = PRIMARY_GUEST_CART_STORAGE_KEY;
const GUEST_SHIPPING_FEE = 50;

export const CART_UPDATED_EVENT = 'chococandy:cart-updated';

interface GuestCartData {
  readonly items: readonly CartItem[];
}

const EMPTY_GUEST_CART: GuestCartData = { items: [] };

function clearAllGuestCartStorage(): void {
  const storage = getDefaultStorage();
  removeStorageKey(PRIMARY_GUEST_CART_STORAGE_KEY, storage);
  removeStorageKey(LEGACY_GUEST_CART_STORAGE_KEY, storage);
  removeStorageKey('decornxt_cart', storage);
}

const EMPTY_SUMMARY: CartSummary = {
  subtotal: 0,
  shipping: 0,
  discount: 0,
  grandTotal: 0,
  itemCount: 0,
};

const EMPTY_CART_STATE: CartState = {
  items: [],
  appliedCoupon: null,
  summary: EMPTY_SUMMARY,
};

function computeGuestState(items: readonly CartItem[]): CartState {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const shipping = items.length > 0 ? GUEST_SHIPPING_FEE : 0;
  return {
    items,
    appliedCoupon: null,
    summary: {
      subtotal,
      shipping,
      discount: 0,
      grandTotal: subtotal + shipping,
      itemCount,
    },
  };
}

function loadGuestItems(): readonly CartItem[] {
  const storage = getDefaultStorage();
  const primaryData = readJsonStorage<GuestCartData>(
    PRIMARY_GUEST_CART_STORAGE_KEY,
    EMPTY_GUEST_CART,
    storage,
  );
  if (Array.isArray(primaryData.items) && primaryData.items.length > 0) {
    return primaryData.items;
  }
  const legacyData = readJsonStorage<GuestCartData>(
    LEGACY_GUEST_CART_STORAGE_KEY,
    EMPTY_GUEST_CART,
    storage,
  );
  if (Array.isArray(legacyData.items) && legacyData.items.length > 0) {
    return legacyData.items;
  }
  return [];
}

function saveGuestItems(items: readonly CartItem[]): CartState {
  const storage = getDefaultStorage();
  writeJsonStorage(PRIMARY_GUEST_CART_STORAGE_KEY, { items }, storage);
  return computeGuestState(items);
}

export interface CartContextValue {
  readonly items: readonly CartItem[];
  readonly appliedCoupon: CouponState | null;
  readonly summary: CartSummary;
  readonly cartCount: number;
  readonly couponValid: boolean;
  readonly couponNotice: string | null;
  readonly isLoading: boolean;
  readonly isUpdating: boolean;
  readonly error: string | null;
  readonly isGuestMode: boolean;
  readonly refreshCart: () => Promise<void>;
  readonly addToCart: (
    productOrId: number | string | Product,
    quantity?: number,
  ) => Promise<CartApiResponse>;
  readonly updateQuantity: (
    cartOrBackendItemId: number | string,
    quantity: number,
  ) => Promise<CartApiResponse>;
  readonly removeFromCart: (cartOrBackendItemId: number | string) => Promise<CartApiResponse>;
  readonly clearCart: () => Promise<void>;
  readonly applyCoupon: (code: string) => Promise<CartApiResponse>;
  readonly removeCoupon: () => Promise<CartApiResponse>;
  readonly validateCoupon: (code: string) => Promise<ApiCouponValidationResponse>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function extractErrorMessage(err: unknown, fallback: string): string {
  if (isApiError(err)) {
    const details = err.details;
    if (details && typeof details === 'object') {
      const firstKey = Object.keys(details)[0];
      const firstVal = firstKey ? (details as Record<string, unknown>)[firstKey] : undefined;
      if (Array.isArray(firstVal) && typeof firstVal[0] === 'string') {
        return firstVal[0];
      }
      if (typeof firstVal === 'string') {
        return firstVal;
      }
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function CartProvider({ children }: { readonly children: ReactNode }) {
  const { isAuthenticated, isInitializing: authLoading } = useAuth();
  const [cartState, setCartState] = useState<CartState>(() => computeGuestState(loadGuestItems()));
  const [couponValid, setCouponValid] = useState<boolean>(true);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const syncInFlightRef = useRef<Promise<void> | null>(null);
  const prevAuthRef = useRef<boolean>(false);

  const applyBackendCartState = useCallback((state: BackendCartState) => {
    setCartState({
      items: state.items,
      appliedCoupon: state.appliedCoupon,
      summary: state.summary,
    });
    setCouponValid(state.couponValid);
    setCouponNotice(state.couponNotice);
    setError(null);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCartState(computeGuestState(loadGuestItems()));
      setCouponValid(true);
      setCouponNotice(null);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const state = await cartApi.getCart();
      applyBackendCartState(state);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load your cart right now.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, applyBackendCartState]);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (isAuthenticated) {
      prevAuthRef.current = true;
      const syncGuestThenFetch = async () => {
        if (syncInFlightRef.current) {
          return syncInFlightRef.current;
        }
        const run = (async () => {
          setIsLoading(true);
          setError(null);
          try {
            const guestItems = loadGuestItems();
            if (guestItems.length > 0) {
              for (const item of guestItems) {
                let backendUuid = item.backendProductId;
                if (!backendUuid) {
                  try {
                    const detail = await catalogApi.getProductDetail(item.slug || item.productId);
                    backendUuid = detail.backendId;
                  } catch {
                    continue;
                  }
                }
                if (backendUuid) {
                  try {
                    await cartApi.addItem({
                      product_id: backendUuid,
                      quantity: item.quantity,
                    });
                  } catch {
                    // Skip out-of-stock or unavailable guest items gracefully without blocking sync
                  }
                }
              }
              clearAllGuestCartStorage();
            }
            const latest = await cartApi.getCart();
            applyBackendCartState(latest);
          } catch (err) {
            setError(extractErrorMessage(err, 'Unable to synchronize cart with your account.'));
          } finally {
            setIsLoading(false);
            syncInFlightRef.current = null;
          }
        })();
        syncInFlightRef.current = run;
        return run;
      };
      void syncGuestThenFetch();
    } else {
      // Clear stale authenticated cart items on explicit logout transition
      if (prevAuthRef.current) {
        prevAuthRef.current = false;
        clearAllGuestCartStorage();
        setCartState(EMPTY_CART_STATE);
      } else {
        setCartState(computeGuestState(loadGuestItems()));
      }
      setCouponValid(true);
      setCouponNotice(null);
      setError(null);
    }
  }, [isAuthenticated, authLoading, applyBackendCartState]);

  useEffect(() => {
    const onCartUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<BackendCartState | undefined>;
      if (customEvent.detail && isAuthenticated) {
        applyBackendCartState(customEvent.detail);
      } else {
        void refreshCart();
      }
    };
    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    return () => window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
  }, [isAuthenticated, applyBackendCartState, refreshCart]);

  const resolveProductForAdd = useCallback(
    async (input: number | string | Product): Promise<Product | null> => {
      if (typeof input === 'object' && input !== null) {
        if (input.backendId && isUuidString(input.backendId)) {
          return input;
        }
        return catalogApi.getProductDetail(input.slug || String(input.id ?? ''));
      }
      return catalogApi.getProductDetail(input);
    },
    [],
  );

  const addToCart = useCallback(
    async (
      productOrId: number | string | Product,
      quantity = 1,
    ): Promise<CartApiResponse> => {
      if (!Number.isFinite(quantity) || quantity < 1) {
        return { success: false, message: 'Quantity must be at least 1.' };
      }
      const cleanQty = Math.floor(quantity);
      setIsUpdating(true);
      setError(null);

      try {
        const product = await resolveProductForAdd(productOrId);
        if (!product) {
          return { success: false, message: 'Product not found in catalog.' };
        }
        if (!product.inStock || product.stock === 0) {
          return { success: false, message: 'This product is currently out of stock.' };
        }

        if (!isAuthenticated) {
          const current = loadGuestItems();
          const existing = current.find(
            (entry) =>
              (product.backendId && entry.backendProductId === product.backendId) ||
              entry.slug === product.slug,
          );
          if (product.stock !== null) {
            const desiredTotal = (existing?.quantity ?? 0) + cleanQty;
            if (desiredTotal > product.stock) {
              return {
                success: false,
                message: `Only ${product.stock} unit(s) available for ${product.name}.`,
              };
            }
          }

          let nextItems: CartItem[];
          if (existing) {
            nextItems = current.map((entry) =>
              entry.slug === existing.slug
                ? { ...entry, quantity: entry.quantity + cleanQty }
                : entry,
            );
          } else {
            const primaryImage = product.images[0];
            const nextCartId = current.reduce((maxId, item) => Math.max(maxId, item.cartId), 0) + 1;
            const newItem: CartItem = {
              cartId: nextCartId,
              backendProductId: product.backendId,
              productId: product.id ?? nextCartId,
              slug: product.slug,
              name: product.name,
              imagePath: primaryImage?.localPath ?? null,
              originalImageUrl: primaryImage?.originalUrl ?? null,
              unitPrice: product.price,
              originalPrice: product.originalPrice,
              quantity: cleanQty,
              maxStock: product.stock,
              isAvailableForPurchase: product.inStock,
            };
            nextItems = [...current, newItem];
          }
          const guestState = saveGuestItems(nextItems);
          setCartState(guestState);
          return {
            success: true,
            cart_count: guestState.summary.itemCount,
            message: 'Added to cart. Sign in to sync your cart and checkout.',
            state: guestState,
          };
        }

        const backendProductId = product.backendId;
        if (!backendProductId) {
          return { success: false, message: 'Unable to resolve product ID for cart.' };
        }

        const result = await cartApi.addItem({
          product_id: backendProductId,
          quantity: cleanQty,
        });
        applyBackendCartState(result.state);
        return {
          success: true,
          cart_count: result.state.summary.itemCount,
          message: result.message || 'Item added to cart.',
          state: result.state,
        };
      } catch (err) {
        const message = extractErrorMessage(err, 'Unable to add item to cart.');
        setError(message);
        return { success: false, message };
      } finally {
        setIsUpdating(false);
      }
    },
    [isAuthenticated, resolveProductForAdd, applyBackendCartState],
  );

  const findTargetItem = useCallback(
    (cartOrBackendItemId: number | string): CartItem | undefined =>
      cartState.items.find(
        (item) =>
          item.backendItemId === String(cartOrBackendItemId) ||
          item.cartId === cartOrBackendItemId,
      ),
    [cartState.items],
  );

  const removeFromCart = useCallback(
    async (cartOrBackendItemId: number | string): Promise<CartApiResponse> => {
      const target = findTargetItem(cartOrBackendItemId);
      if (!target) {
        return { success: false, message: 'Cart item not found.' };
      }

      if (!isAuthenticated) {
        const nextItems = loadGuestItems().filter((item) => item.slug !== target.slug);
        const guestState = saveGuestItems(nextItems);
        setCartState(guestState);
        return {
          success: true,
          cart_count: guestState.summary.itemCount,
          message: 'Removed from cart.',
          state: guestState,
        };
      }

      if (!target.backendItemId) {
        return { success: false, message: 'Cart item identifier missing.' };
      }

      setIsUpdating(true);
      setError(null);
      try {
        const result = await cartApi.removeItem(target.backendItemId);
        applyBackendCartState(result.state);
        return {
          success: true,
          cart_count: result.state.summary.itemCount,
          message: result.message || 'Item removed from cart.',
          state: result.state,
        };
      } catch (err) {
        const message = extractErrorMessage(err, 'Unable to remove item from cart.');
        setError(message);
        return { success: false, message };
      } finally {
        setIsUpdating(false);
      }
    },
    [isAuthenticated, findTargetItem, applyBackendCartState],
  );

  const updateQuantity = useCallback(
    async (cartOrBackendItemId: number | string, quantity: number): Promise<CartApiResponse> => {
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return removeFromCart(cartOrBackendItemId);
      }
      const cleanQty = Math.floor(quantity);
      const target = findTargetItem(cartOrBackendItemId);
      if (!target) {
        return { success: false, message: 'Cart item not found.' };
      }

      if (!isAuthenticated) {
        if (target.maxStock !== null && cleanQty > target.maxStock) {
          return {
            success: false,
            message: `Only ${target.maxStock} unit(s) available for ${target.name}.`,
          };
        }
        const nextItems = loadGuestItems().map((item) =>
          item.slug === target.slug ? { ...item, quantity: cleanQty } : item,
        );
        const guestState = saveGuestItems(nextItems);
        setCartState(guestState);
        return {
          success: true,
          cart_count: guestState.summary.itemCount,
          message: 'Cart quantity updated.',
          state: guestState,
        };
      }

      if (!target.backendItemId) {
        return { success: false, message: 'Cart item identifier missing.' };
      }

      setIsUpdating(true);
      setError(null);
      try {
        const result = await cartApi.updateItem(target.backendItemId, cleanQty);
        applyBackendCartState(result.state);
        return {
          success: true,
          cart_count: result.state.summary.itemCount,
          message: result.message || 'Cart updated.',
          state: result.state,
        };
      } catch (err) {
        const message = extractErrorMessage(err, 'Unable to update cart quantity.');
        setError(message);
        return { success: false, message };
      } finally {
        setIsUpdating(false);
      }
    },
    [isAuthenticated, findTargetItem, removeFromCart, applyBackendCartState],
  );

  const clearCart = useCallback(async () => {
    if (!isAuthenticated) {
      clearAllGuestCartStorage();
      setCartState(EMPTY_CART_STATE);
      return;
    }

    setIsUpdating(true);
    setError(null);
    try {
      const result = await cartApi.clearCart();
      applyBackendCartState(result.state);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to clear cart.'));
    } finally {
      setIsUpdating(false);
    }
  }, [isAuthenticated, applyBackendCartState]);

  const applyCoupon = useCallback(
    async (code: string): Promise<CartApiResponse> => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) {
        return { success: false, message: 'Enter a promo code to apply.' };
      }
      if (!isAuthenticated) {
        return {
          success: false,
          message: 'Please sign in to validate and apply a promo code.',
        };
      }

      setIsUpdating(true);
      setError(null);
      try {
        const result = await cartApi.applyCoupon(normalized);
        applyBackendCartState(result.state);
        return {
          success: true,
          cart_count: result.state.summary.itemCount,
          message: result.message || `Coupon ${normalized} applied.`,
          state: result.state,
        };
      } catch (err) {
        const message = extractErrorMessage(err, 'Invalid or ineligible promo code.');
        return { success: false, message };
      } finally {
        setIsUpdating(false);
      }
    },
    [isAuthenticated, applyBackendCartState],
  );

  const removeCoupon = useCallback(async (): Promise<CartApiResponse> => {
    if (!isAuthenticated) {
      return { success: true, message: 'Coupon removed.', state: cartState };
    }

    setIsUpdating(true);
    setError(null);
    try {
      const result = await cartApi.removeCoupon();
      applyBackendCartState(result.state);
      return {
        success: true,
        cart_count: result.state.summary.itemCount,
        message: result.message || 'Coupon removed.',
        state: result.state,
      };
    } catch (err) {
      const message = extractErrorMessage(err, 'Unable to remove promo code.');
      return { success: false, message };
    } finally {
      setIsUpdating(false);
    }
  }, [isAuthenticated, cartState, applyBackendCartState]);

  const validateCoupon = useCallback(
    (code: string) => cartApi.validateCoupon(code),
    [],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items: cartState.items,
      appliedCoupon: cartState.appliedCoupon,
      summary: cartState.summary,
      cartCount: cartState.summary.itemCount,
      couponValid,
      couponNotice,
      isLoading,
      isUpdating,
      error,
      isGuestMode: !isAuthenticated,
      refreshCart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      applyCoupon,
      removeCoupon,
      validateCoupon,
    }),
    [
      cartState,
      couponValid,
      couponNotice,
      isLoading,
      isUpdating,
      error,
      isAuthenticated,
      refreshCart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      applyCoupon,
      removeCoupon,
      validateCoupon,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside a CartProvider.');
  }
  return ctx;
}

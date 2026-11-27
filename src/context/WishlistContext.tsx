import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  catalogApi,
  isApiError,
  isUuidString,
  wishlistApi,
} from '@/services/api';
import type { Product, WishlistActionResult, WishlistItem } from '@/types';
import { useAuth } from './AuthContext';
import { CART_UPDATED_EVENT } from './CartContext';

export interface WishlistToggleResult extends WishlistActionResult {
  readonly requiresAuth?: boolean;
}

export interface WishlistContextValue {
  readonly items: readonly WishlistItem[];
  readonly wishlistCount: number;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly refreshWishlist: () => Promise<void>;
  readonly isInWishlist: (identifier: number | string) => boolean;
  readonly toggleWishlist: (identifier: number | string | Product) => Promise<WishlistToggleResult>;
  readonly removeFromWishlist: (itemIdOrIdentifier: number | string) => Promise<WishlistActionResult>;
  readonly clearWishlist: () => Promise<void>;
  readonly moveToCart: (itemId: string, quantity?: number) => Promise<{
    readonly success: boolean;
    readonly message: string;
  }>;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

function extractWishlistError(err: unknown, fallback: string): string {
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

export function WishlistProvider({ children }: { readonly children: ReactNode }) {
  const { isAuthenticated, isInitializing: authLoading } = useAuth();
  const [items, setItems] = useState<readonly WishlistItem[]>([]);
  const [wishlistCount, setWishlistCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      setWishlistCount(0);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await wishlistApi.getWishlist();
      setItems(data.items);
      setWishlistCount(data.count);
    } catch (err) {
      setError(extractWishlistError(err, 'Unable to load wishlist right now.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (isAuthenticated) {
      void refreshWishlist();
    } else {
      setItems([]);
      setWishlistCount(0);
      setError(null);
    }
  }, [isAuthenticated, authLoading, refreshWishlist]);

  const isInWishlist = useCallback(
    (identifier: number | string): boolean => {
      if (typeof identifier === 'number') {
        return items.some((item) => item.productId === identifier);
      }
      return items.some(
        (item) => item.backendProductId === identifier || item.slug === identifier,
      );
    },
    [items],
  );

  const findWishlistItem = useCallback(
    (identifier: number | string | Product): WishlistItem | undefined => {
      if (typeof identifier === 'object' && identifier !== null) {
        return items.find(
          (item) =>
            (identifier.backendId && item.backendProductId === identifier.backendId) ||
            item.slug === identifier.slug ||
            item.productId === identifier.id,
        );
      }
      return items.find(
        (item) =>
          item.backendItemId === String(identifier) ||
          item.backendProductId === String(identifier) ||
          item.slug === String(identifier) ||
          item.productId === identifier,
      );
    },
    [items],
  );

  const toggleWishlist = useCallback(
    async (identifier: number | string | Product): Promise<WishlistToggleResult> => {
      if (!isAuthenticated) {
        return {
          success: false,
          requiresAuth: true,
          message: 'Please sign in to save items to your wishlist.',
          items,
        };
      }

      const existing = findWishlistItem(identifier);
      setError(null);

      try {
        if (existing?.backendItemId) {
          const result = await wishlistApi.removeItem(existing.backendItemId);
          setItems(result.items);
          setWishlistCount(result.count);
          return {
            success: true,
            action: 'removed',
            message: result.message || 'Removed from wishlist.',
            items: result.items,
          };
        }

        let backendProductId: string | undefined;
        if (typeof identifier === 'object' && identifier !== null) {
          backendProductId =
            identifier.backendId ??
            (await catalogApi.getProductDetail(identifier.slug || String(identifier.id ?? ''))).backendId;
        } else if (typeof identifier === 'string' && isUuidString(identifier)) {
          backendProductId = identifier;
        } else {
          backendProductId = (await catalogApi.getProductDetail(identifier)).backendId;
        }

        if (!backendProductId) {
          return {
            success: false,
            message: 'Unable to resolve product ID for wishlist.',
            items,
          };
        }

        const result = await wishlistApi.addItem(backendProductId);
        setItems(result.items);
        setWishlistCount(result.count);
        return {
          success: true,
          action: 'added',
          message: result.message || 'Added to wishlist.',
          items: result.items,
        };
      } catch (err) {
        const message = extractWishlistError(err, 'Unable to update your wishlist.');
        setError(message);
        return {
          success: false,
          message,
          items,
        };
      }
    },
    [isAuthenticated, findWishlistItem, items],
  );

  const removeFromWishlist = useCallback(
    async (itemIdOrIdentifier: number | string): Promise<WishlistActionResult> => {
      if (!isAuthenticated) {
        return {
          success: false,
          message: 'Please sign in to manage your wishlist.',
          items,
        };
      }
      const existing = findWishlistItem(itemIdOrIdentifier);
      if (!existing?.backendItemId) {
        return {
          success: false,
          message: 'Wishlist item not found.',
          items,
        };
      }
      try {
        const result = await wishlistApi.removeItem(existing.backendItemId);
        setItems(result.items);
        setWishlistCount(result.count);
        return {
          success: true,
          action: 'removed',
          message: result.message,
          items: result.items,
        };
      } catch (err) {
        const message = extractWishlistError(err, 'Unable to remove wishlist item.');
        setError(message);
        return { success: false, message, items };
      }
    },
    [isAuthenticated, findWishlistItem, items],
  );

  const clearWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      setWishlistCount(0);
      return;
    }
    try {
      const result = await wishlistApi.clearWishlist();
      setItems(result.items);
      setWishlistCount(result.count);
    } catch (err) {
      setError(extractWishlistError(err, 'Unable to clear wishlist.'));
    }
  }, [isAuthenticated]);

  const moveToCart = useCallback(
    async (itemId: string, quantity = 1) => {
      if (!isAuthenticated) {
        return {
          success: false,
          message: 'Please sign in to move items to your cart.',
        };
      }
      try {
        const result = await wishlistApi.moveToCart(itemId, { quantity });
        await refreshWishlist();
        window.dispatchEvent(
          new CustomEvent(CART_UPDATED_EVENT, { detail: result.cartState }),
        );
        return {
          success: true,
          message: result.message || 'Moved item to cart.',
        };
      } catch (err) {
        const message = extractWishlistError(err, 'Unable to move item to cart.');
        return { success: false, message };
      }
    },
    [isAuthenticated, refreshWishlist],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      items,
      wishlistCount,
      isLoading,
      error,
      refreshWishlist,
      isInWishlist,
      toggleWishlist,
      removeFromWishlist,
      clearWishlist,
      moveToCart,
    }),
    [
      items,
      wishlistCount,
      isLoading,
      error,
      refreshWishlist,
      isInWishlist,
      toggleWishlist,
      removeFromWishlist,
      clearWishlist,
      moveToCart,
    ],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used inside a WishlistProvider.');
  }
  return ctx;
}

import type { WishlistActionResult, WishlistItem, WishlistState } from '@/types';
import { productService } from './productService';
import { getDefaultStorage, readJsonStorage, writeJsonStorage, type StorageAdapter } from './storage';

export const WISHLIST_STORAGE_KEY = 'decornxt_wishlist_v1';

const EMPTY_WISHLIST: WishlistState = { items: [] };

function resolveProductIdentifier(identifier: number | string): {
  slug: string;
  productId: number | null;
} | null {
  const product =
    typeof identifier === 'number'
      ? productService.getProductById(identifier)
      : productService.getProductBySlug(identifier);

  if (!product) {
    return null;
  }
  return { slug: product.slug, productId: product.id };
}

export function createWishlistService(storage: StorageAdapter = getDefaultStorage()) {
  const load = (): WishlistState => readJsonStorage<WishlistState>(WISHLIST_STORAGE_KEY, EMPTY_WISHLIST, storage);
  const save = (state: WishlistState): WishlistState => {
    writeJsonStorage(WISHLIST_STORAGE_KEY, state, storage);
    return state;
  };

  return {
    getWishlistState(): WishlistState {
      return load();
    },

    isInWishlist(identifier: number | string): boolean {
      const items = load().items;
      if (typeof identifier === 'number') {
        return items.some((item) => item.productId === identifier);
      }
      return items.some((item) => item.slug === identifier);
    },

    addToWishlist(identifier: number | string): WishlistActionResult {
      const resolved = resolveProductIdentifier(identifier);
      const current = load();
      if (!resolved) {
        return {
          success: false,
          message: 'Product not found in catalog.',
          items: current.items,
        };
      }

      if (current.items.some((item) => item.slug === resolved.slug)) {
        return {
          success: true,
          action: 'added',
          message: 'Product is already in your wishlist.',
          items: current.items,
        };
      }

      const nextItem: WishlistItem = {
        productId: resolved.productId,
        slug: resolved.slug,
        addedAt: new Date().toISOString(),
      };
      const nextState = save({ items: [...current.items, nextItem] });
      return {
        success: true,
        action: 'added',
        message: 'Added to wishlist.',
        items: nextState.items,
      };
    },

    removeFromWishlist(identifier: number | string): WishlistActionResult {
      const current = load();
      const nextItems =
        typeof identifier === 'number'
          ? current.items.filter((item) => item.productId !== identifier)
          : current.items.filter((item) => item.slug !== identifier);

      if (nextItems.length === current.items.length) {
        return {
          success: false,
          message: 'Product not found in wishlist.',
          items: current.items,
        };
      }

      const nextState = save({ items: nextItems });
      return {
        success: true,
        action: 'removed',
        message: 'Removed from wishlist.',
        items: nextState.items,
      };
    },

    toggleWishlist(identifier: number | string): WishlistActionResult {
      if (this.isInWishlist(identifier)) {
        return this.removeFromWishlist(identifier);
      }
      return this.addToWishlist(identifier);
    },

    clearWishlist(): WishlistState {
      return save(EMPTY_WISHLIST);
    },
  };
}

export const wishlistService = createWishlistService();

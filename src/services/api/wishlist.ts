import type {
  ApiCart,
  ApiWishlist,
  ApiWishlistItem,
  WishlistItem,
} from '@/types';
import {
  mapApiCartToState,
  mapCartProductSummaryToProduct,
  type BackendCartState,
} from './cart';
import { apiClient } from './client';
import { stableNumericIdFromUuid } from './mediaUrl';

export function mapApiWishlistItem(item: ApiWishlistItem): WishlistItem {
  return {
    productId: item.product.external_id ?? stableNumericIdFromUuid(item.product.id),
    slug: item.product.slug,
    addedAt: item.created_at,
    backendItemId: item.id,
    backendProductId: item.product.id,
    productSnapshot: mapCartProductSummaryToProduct(item.product),
  };
}

export function mapApiWishlist(wishlist: ApiWishlist): {
  readonly items: readonly WishlistItem[];
  readonly count: number;
} {
  return {
    items: (wishlist.items ?? []).map(mapApiWishlistItem),
    count: wishlist.count ?? wishlist.items?.length ?? 0,
  };
}

export const wishlistApi = {
  async getWishlist(): Promise<{
    readonly items: readonly WishlistItem[];
    readonly count: number;
  }> {
    const response = await apiClient.get<ApiWishlist>('/wishlist/');
    return mapApiWishlist(response);
  },

  async getCount(): Promise<number> {
    const response = await apiClient.get<{ readonly count: number }>('/wishlist/count/');
    return response.count ?? 0;
  },

  async addItem(productId: string): Promise<{
    readonly message: string;
    readonly items: readonly WishlistItem[];
    readonly count: number;
  }> {
    const response = await apiClient.post<{
      readonly message: string;
      readonly wishlist: ApiWishlist;
      readonly count: number;
    }>('/wishlist/items/', { product_id: productId });
    return {
      message: response.message,
      ...mapApiWishlist(response.wishlist),
    };
  },

  async removeItem(itemId: string): Promise<{
    readonly message: string;
    readonly items: readonly WishlistItem[];
    readonly count: number;
  }> {
    const response = await apiClient.delete<{
      readonly message: string;
      readonly wishlist?: ApiWishlist;
      readonly count?: number;
    }>(`/wishlist/items/${encodeURIComponent(itemId)}/`);
    if (response?.wishlist) {
      return {
        message: response.message ?? 'Removed from wishlist.',
        ...mapApiWishlist(response.wishlist),
      };
    }
    const refreshed = await this.getWishlist();
    return {
      message: response?.message ?? 'Removed from wishlist.',
      ...refreshed,
    };
  },

  async clearWishlist(): Promise<{
    readonly items: readonly WishlistItem[];
    readonly count: number;
  }> {
    await apiClient.delete('/wishlist/');
    return { items: [], count: 0 };
  },

  async moveToCart(
    itemId: string,
    options: { readonly quantity?: number; readonly store_id?: number | null } = {},
  ): Promise<{
    readonly message: string;
    readonly cartState: BackendCartState;
    readonly wishlistCount: number;
  }> {
    const response = await apiClient.post<{
      readonly message: string;
      readonly cart: ApiCart;
      readonly wishlist_count: number;
    }>(`/wishlist/items/${encodeURIComponent(itemId)}/move-to-cart/`, {
      quantity: options.quantity ?? 1,
      store_id: options.store_id ?? null,
    });
    return {
      message: response.message,
      cartState: mapApiCartToState(response.cart),
      wishlistCount: response.wishlist_count,
    };
  },
};

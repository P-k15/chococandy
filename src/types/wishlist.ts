/** Wishlist item and /api/wishlist.php contract types */
export interface WishlistItem {
  readonly productId: number | null;
  readonly slug: string;
  readonly addedAt: string;
  readonly backendItemId?: string;
  readonly backendProductId?: string;
  readonly productSnapshot?: import('./catalog').Product;
}

export interface WishlistState {
  readonly items: readonly WishlistItem[];
}

export interface WishlistActionResult {
  readonly success: boolean;
  readonly action?: 'added' | 'removed';
  readonly message: string;
  readonly items: readonly WishlistItem[];
}

/** Shopping cart, coupon, and /api/cart.php & /api/coupon.php contract types */
export interface CartItem {
  readonly cartId: number;
  readonly productId: number;
  readonly slug: string;
  readonly name: string;
  readonly imagePath: string | null;
  readonly originalImageUrl: string | null;
  readonly unitPrice: number;
  readonly originalPrice: number | null;
  readonly quantity: number;
  /** Exact upper bound when observed; null when catalog card did not disclose stock count. */
  readonly maxStock: number | null;
  readonly backendItemId?: string;
  readonly backendProductId?: string;
  readonly isAvailableForPurchase?: boolean;
}

export interface CouponState {
  readonly code: string;
  readonly discountAmount: number;
  readonly description: string;
}

export interface CartSummary {
  readonly subtotal: number;
  readonly shipping: number;
  readonly discount: number;
  readonly grandTotal: number;
  readonly itemCount: number;
  readonly isFreeDelivery?: boolean;
}

export interface CartState {
  readonly items: readonly CartItem[];
  readonly appliedCoupon: CouponState | null;
  readonly summary: CartSummary;
}

export interface CartApiResponse {
  readonly success: boolean;
  readonly cart_count?: number;
  readonly message?: string;
  readonly state?: CartState;
}

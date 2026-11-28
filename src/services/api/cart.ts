import type {
  ApiCart,
  ApiCartItem,
  ApiCartMutationResponse,
  ApiCartProductSummary,
  ApiCartSummary,
  ApiCouponSummary,
  ApiCouponValidationResponse,
  CartItem,
  CartState,
  Product,
} from '@/types';
import { apiClient } from './client';
import {
  extractFilenameFromPath,
  parseDecimal,
  resolveMediaUrl,
  stableNumericIdFromUuid,
} from './mediaUrl';

export interface BackendCartState extends CartState {
  readonly backendCartId: string;
  readonly couponValid: boolean;
  readonly couponNotice: string | null;
  readonly couponDetail: ApiCouponSummary | null;
}

export function mapCartProductSummaryToProduct(summary: ApiCartProductSummary): Product {
  const imageLocalPath = summary.primary_image
    ? resolveMediaUrl(summary.primary_image.image_url, summary.primary_image.resolved_image_url)
    : null;
  const imageOriginalUrl =
    summary.primary_image?.resolved_image_url ?? summary.primary_image?.image_url ?? '';

  return {
    id: summary.external_id ?? stableNumericIdFromUuid(summary.id),
    backendId: summary.id,
    slug: summary.slug,
    sku: summary.sku ?? null,
    name: summary.name,
    categoryId: summary.category?.id ?? 0,
    categorySlug: summary.category?.slug ?? null,
    categoryName: summary.category?.name ?? 'Decor',
    price: parseDecimal(summary.price, 0),
    originalPrice:
      summary.original_price !== null && summary.original_price !== undefined
        ? parseDecimal(summary.original_price, 0)
        : null,
    discountPercent: null,
    inStock:
      Boolean(summary.is_available) &&
      (summary.stock_quantity === null || summary.stock_quantity > 0),
    stock: summary.stock_quantity ?? null,
    shortDescription: null,
    descriptionBullets: null,
    deliveryEstimate: null,
    images: summary.primary_image
      ? [
          {
            id: summary.primary_image.id,
            filename: extractFilenameFromPath(imageLocalPath ?? imageOriginalUrl),
            originalUrl: imageOriginalUrl,
            localPath: imageLocalPath,
            alt: summary.primary_image.alt_text?.trim() || summary.name,
          },
        ]
      : [],
    ratingAverage: null,
    reviewCount: 0,
    isFeatured: false,
  };
}

function mapApiCartItem(item: ApiCartItem): CartItem {
  const primaryImage = item.product.primary_image;
  return {
    cartId: stableNumericIdFromUuid(item.id),
    backendItemId: item.id,
    backendProductId: item.product.id,
    productId: item.product.external_id ?? stableNumericIdFromUuid(item.product.id),
    slug: item.product.slug,
    name: item.product.name,
    imagePath: primaryImage
      ? resolveMediaUrl(primaryImage.image_url, primaryImage.resolved_image_url)
      : null,
    originalImageUrl: primaryImage?.resolved_image_url ?? primaryImage?.image_url ?? null,
    unitPrice: parseDecimal(item.unit_price, parseDecimal(item.product.price, 0)),
    originalPrice:
      item.product.original_price !== null && item.product.original_price !== undefined
        ? parseDecimal(item.product.original_price, 0)
        : null,
    quantity: item.quantity,
    maxStock: item.product.stock_quantity ?? null,
    isAvailableForPurchase: item.is_available_for_purchase,
  };
}

export function mapApiCartToState(apiCart: ApiCart): BackendCartState {
  const discount = parseDecimal(apiCart.summary.discount, 0);
  const appliedCoupon = apiCart.coupon
    ? {
        code: apiCart.coupon.code,
        discountAmount: discount,
        description: apiCart.coupon.description || apiCart.coupon.code,
      }
    : null;

  return {
    backendCartId: apiCart.id,
    items: apiCart.items.map(mapApiCartItem),
    appliedCoupon,
    couponValid: apiCart.summary.coupon_valid,
    couponNotice: apiCart.summary.coupon_notice,
    couponDetail: apiCart.coupon,
    summary: {
      subtotal: parseDecimal(apiCart.summary.subtotal, 0),
      shipping: parseDecimal(apiCart.summary.shipping, 0),
      discount,
      grandTotal: parseDecimal(apiCart.summary.grand_total, 0),
      itemCount: apiCart.summary.total_quantity,
      isFreeDelivery:
        apiCart.summary.is_free_delivery ??
        (parseDecimal(apiCart.summary.shipping, 0) === 0 &&
          parseDecimal(apiCart.summary.subtotal, 0) > 399 &&
          apiCart.items.length > 0),
    },
  };
}

export const cartApi = {
  async getCart(storeId?: number | null): Promise<BackendCartState> {
    const response = await apiClient.get<ApiCart>('/cart/', {
      query: storeId ? { store_id: storeId } : undefined,
    });
    return mapApiCartToState(response);
  },

  getCartSummary(storeId?: number | null): Promise<ApiCartSummary> {
    return apiClient.get<ApiCartSummary>('/cart/summary/', {
      query: storeId ? { store_id: storeId } : undefined,
    });
  },

  async addItem(payload: {
    readonly product_id: string;
    readonly quantity?: number;
    readonly store_id?: number | null;
  }): Promise<{ message: string; state: BackendCartState }> {
    const response = await apiClient.post<ApiCartMutationResponse>('/cart/items/', {
      product_id: payload.product_id,
      quantity: payload.quantity ?? 1,
      store_id: payload.store_id ?? null,
    });
    return {
      message: response.message,
      state: mapApiCartToState(response.cart),
    };
  },

  async updateItem(
    itemId: string,
    quantity: number,
  ): Promise<{ message: string; state: BackendCartState }> {
    const response = await apiClient.patch<ApiCartMutationResponse>(
      `/cart/items/${encodeURIComponent(itemId)}/`,
      { quantity },
    );
    return {
      message: response.message,
      state: mapApiCartToState(response.cart),
    };
  },

  async removeItem(itemId: string): Promise<{ message: string; state: BackendCartState }> {
    const response = await apiClient.delete<ApiCartMutationResponse>(
      `/cart/items/${encodeURIComponent(itemId)}/`,
    );
    return {
      message: response.message,
      state: mapApiCartToState(response.cart),
    };
  },

  async clearCart(storeId?: number | null): Promise<{ message: string; state: BackendCartState }> {
    const response = await apiClient.delete<ApiCartMutationResponse>('/cart/', {
      query: storeId ? { store_id: storeId } : undefined,
    });
    return {
      message: response.message,
      state: mapApiCartToState(response.cart),
    };
  },

  async applyCoupon(
    code: string,
    storeId?: number | null,
  ): Promise<{ message: string; state: BackendCartState }> {
    const response = await apiClient.post<ApiCartMutationResponse>('/cart/coupon/', {
      code: code.trim().toUpperCase(),
      store_id: storeId ?? null,
    });
    return {
      message: response.message,
      state: mapApiCartToState(response.cart),
    };
  },

  async removeCoupon(
    storeId?: number | null,
  ): Promise<{ message: string; state: BackendCartState }> {
    const response = await apiClient.delete<ApiCartMutationResponse>('/cart/coupon/', {
      query: storeId ? { store_id: storeId } : undefined,
    });
    return {
      message: response.message,
      state: mapApiCartToState(response.cart),
    };
  },

  validateCoupon(
    code: string,
    storeId?: number | null,
  ): Promise<ApiCouponValidationResponse> {
    return apiClient.post<ApiCouponValidationResponse>('/coupons/validate/', {
      code: code.trim().toUpperCase(),
      store_id: storeId ?? null,
    });
  },
};

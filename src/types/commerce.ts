export interface ApiPaginatedResponse<T> {
  readonly count: number;
  readonly total_pages: number;
  readonly page: number;
  readonly page_size: number;
  readonly next: string | null;
  readonly previous: string | null;
  readonly results: readonly T[];
}

export interface ApiCategorySummary {
  readonly id: number;
  readonly name: string;
  readonly slug: string;
  readonly image_url: string | null;
  readonly resolved_image_url: string | null;
  readonly display_order: number;
}

export interface ApiCategory extends ApiCategorySummary {
  readonly description: string | null;
  readonly parent: number | null;
  readonly is_active: boolean;
  readonly product_count: number;
  readonly created_at: string;
  readonly updated_at: string;
  readonly children?: readonly ApiCategory[];
}

export interface ApiProductImage {
  readonly id: string;
  readonly image_url: string | null;
  readonly resolved_image_url?: string | null;
  readonly alt_text: string | null;
  readonly display_order: number;
  readonly is_primary: boolean;
}

export interface ApiProductSpecification {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly display_order: number;
}

export interface ApiProductListItem {
  readonly id: string;
  readonly external_id: number | null;
  readonly name: string;
  readonly slug: string;
  readonly sku: string | null;
  readonly category: ApiCategorySummary | null;
  readonly price: string;
  readonly original_price: string | null;
  readonly discount_percent: number | null;
  readonly stock_quantity: number | null;
  readonly rating_average: string | number | null;
  readonly rating_count: number;
  readonly delivery_estimate: string | null;
  readonly is_featured: boolean;
  readonly is_available: boolean;
  readonly is_active: boolean;
  readonly primary_image: ApiProductImage | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ApiProductDetail extends ApiProductListItem {
  readonly short_description: string | null;
  readonly description: string | null;
  readonly images: readonly ApiProductImage[];
  readonly specifications: readonly ApiProductSpecification[];
}

export interface ApiStore {
  readonly id: number;
  readonly name: string;
  readonly slug: string;
  readonly address: string;
  readonly city: string;
  readonly state: string;
  readonly pincode: string | null;
  readonly phone_number: string | null;
  readonly email: string | null;
  readonly latitude: string | number | null;
  readonly longitude: string | number | null;
  readonly is_active: boolean;
  readonly serviceable_pincodes: readonly string[];
  readonly has_serviceable_pincodes: boolean;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface ApiStoreServiceabilityResponse {
  readonly pincode: string;
  readonly is_serviceable: boolean;
  readonly stores: readonly {
    readonly id: number;
    readonly name: string;
    readonly slug: string;
    readonly serviceable_pincodes: readonly string[];
    readonly has_serviceable_pincodes: boolean;
  }[];
  readonly message: string;
}

export interface ApiCartProductSummary {
  readonly id: string;
  readonly external_id: number | null;
  readonly name: string;
  readonly slug: string;
  readonly sku: string | null;
  readonly category: { readonly id: number; readonly name: string; readonly slug: string } | null;
  readonly price: string;
  readonly original_price: string | null;
  readonly stock_quantity: number | null;
  readonly is_available: boolean;
  readonly is_active: boolean;
  readonly primary_image: ApiProductImage | null;
}

export interface ApiCartItem {
  readonly id: string;
  readonly product: ApiCartProductSummary;
  readonly quantity: number;
  readonly unit_price: string;
  readonly line_total: string;
  readonly is_available_for_purchase: boolean;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ApiCouponSummary {
  readonly id: string;
  readonly code: string;
  readonly description: string;
  readonly discount_type: 'percentage' | 'fixed';
  readonly discount_value: string;
  readonly minimum_cart_value: string;
  readonly maximum_discount_amount: string | null;
}

export interface ApiCartSummary {
  readonly item_count: number;
  readonly total_quantity: number;
  readonly subtotal: string;
  readonly shipping: string;
  readonly discount: string;
  readonly grand_total: string;
  readonly currency: string;
  readonly coupon_valid: boolean;
  readonly coupon_notice: string | null;
  readonly coupon?: ApiCouponSummary | null;
  readonly free_delivery_threshold?: string;
  readonly is_free_delivery?: boolean;
}

export interface ApiCart {
  readonly id: string;
  readonly store: { readonly id: number; readonly name: string; readonly slug: string } | null;
  readonly items: readonly ApiCartItem[];
  readonly coupon: ApiCouponSummary | null;
  readonly summary: ApiCartSummary;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ApiCartMutationResponse {
  readonly message: string;
  readonly item?: ApiCartItem;
  readonly cart: ApiCart;
}

export interface ApiCouponValidationResponse {
  readonly valid: boolean;
  readonly code: string;
  readonly discount_type: 'percentage' | 'fixed';
  readonly discount_value: string;
  readonly discount_amount: string;
  readonly subtotal: string;
  readonly shipping: string;
  readonly grand_total: string;
  readonly currency: string;
  readonly coupon: ApiCouponSummary;
  readonly message: string;
}

export interface ApiWishlistItem {
  readonly id: string;
  readonly product: ApiCartProductSummary;
  readonly created_at: string;
}

export interface ApiWishlist {
  readonly id: string;
  readonly items: readonly ApiWishlistItem[];
  readonly count: number;
  readonly updated_at?: string;
}

export interface ApiAddress {
  readonly id: string;
  readonly full_name: string;
  readonly phone_number: string;
  readonly address_line_1: string;
  readonly address_line_2: string | null;
  readonly landmark: string | null;
  readonly city: string;
  readonly state: string;
  readonly pincode: string;
  readonly address_type: 'home' | 'work' | 'other';
  readonly is_default: boolean;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface AddressInputPayload {
  readonly full_name: string;
  readonly phone_number: string;
  readonly address_line_1: string;
  readonly address_line_2?: string | null;
  readonly landmark?: string | null;
  readonly city: string;
  readonly state: string;
  readonly pincode: string;
  readonly address_type: 'home' | 'work' | 'other';
  readonly is_default?: boolean;
}

export interface ApiCheckoutValidationResponse {
  readonly valid: boolean;
  readonly shipping_address: Record<string, unknown>;
  readonly billing_address: Record<string, unknown>;
  readonly store: {
    readonly id: number;
    readonly name: string;
    readonly slug: string;
    readonly city: string;
    readonly state: string;
    readonly pincode: string | null;
  } | null;
  readonly pincode_serviceable: boolean;
  readonly coupon: ApiCouponSummary | null;
  readonly items: readonly {
    readonly product_id: string;
    readonly product_name: string;
    readonly product_slug: string;
    readonly product_sku: string | null;
    readonly quantity: number;
    readonly unit_price: string;
    readonly line_total: string;
  }[];
  readonly summary: {
    readonly item_count: number;
    readonly total_quantity: number;
    readonly subtotal: string;
    readonly shipping_charge: string;
    readonly discount_amount: string;
    readonly total_amount: string;
    readonly currency: string;
    readonly free_delivery_threshold?: string;
    readonly is_free_delivery?: boolean;
  };
}

export interface ApiOrderItem {
  readonly id: string;
  readonly product_id: string | null;
  readonly product_name: string;
  readonly product_slug: string;
  readonly product_sku: string | null;
  readonly primary_image_url: string | null;
  readonly quantity: number;
  readonly unit_price: string;
  readonly original_price: string | null;
  readonly total_price: string;
}

export interface ApiOrderPayment {
  readonly id: string;
  readonly gateway: string;
  readonly gateway_order_id: string | null;
  readonly gateway_payment_id: string | null;
  readonly amount: string;
  readonly refunded_amount: string;
  readonly currency: string;
  readonly status: string;
  readonly signature_verified: boolean;
  readonly failure_reason?: string | null;
  readonly verified_at: string | null;
  readonly created_at: string;
}

export interface ApiOrderStatus {
  readonly id: string;
  readonly order_number: string;
  readonly order_status: string;
  readonly payment_status: string;
  readonly payment_method: string;
  readonly is_cancellable?: boolean;
  readonly delivery_estimate?: string | null;
  readonly store_id?: number | null;
  readonly store_name?: string | null;
  readonly confirmed_at?: string | null;
  readonly shipped_at?: string | null;
  readonly delivered_at?: string | null;
  readonly cancelled_at?: string | null;
  readonly cancellation_reason?: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ApiOrderSummary {
  readonly id: string;
  readonly order_number: string;
  readonly order_status: string;
  readonly payment_status: string;
  readonly payment_method: 'razorpay' | 'cod' | string;
  readonly subtotal: string;
  readonly shipping_charge: string;
  readonly shipping_fee?: string;
  readonly discount_amount: string;
  readonly total_amount: string;
  readonly coupon_code: string | null;
  readonly customer_name?: string | null;
  readonly customer_email?: string | null;
  readonly customer_phone?: string | null;
  readonly store_id?: number | null;
  readonly store_name?: string | null;
  readonly store_name_snapshot?: string | null;
  readonly item_count?: number;
  readonly items?: readonly ApiOrderItem[];
  readonly shipping_address?: {
    readonly full_name?: string;
    readonly phone_number?: string;
    readonly address_line1?: string;
    readonly address_line2?: string;
    readonly city?: string;
    readonly state?: string;
    readonly postal_code?: string;
  } | null;
  readonly shipping_address_snapshot?: Record<string, unknown> | null;
  readonly billing_address_snapshot?: Record<string, unknown> | null;
  readonly confirmed_at?: string | null;
  readonly shipped_at?: string | null;
  readonly delivered_at?: string | null;
  readonly cancelled_at?: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ApiOrderDetail extends ApiOrderSummary {
  readonly requires_manual_review?: boolean;
  readonly shipping_address_snapshot: Record<string, unknown>;
  readonly billing_address_snapshot: Record<string, unknown>;
  readonly notes: string | null;
  readonly cancellation_reason?: string | null;
  readonly items: readonly ApiOrderItem[];
  readonly payments?: readonly ApiOrderPayment[];
  readonly idempotent_replay?: boolean;
  readonly payment_expires_at?: string | null;
}

export type EventInquiryType = 'birthday' | 'anniversary' | 'baby_shower' | 'other';
export type EventInquiryStatus = 'new' | 'contacted' | 'quoted' | 'closed';

export interface ApiEventInquiry {
  readonly id: string;
  readonly event_type: EventInquiryType;
  readonly event_type_display: string;
  readonly customer_name: string;
  readonly email: string;
  readonly phone_number: string;
  readonly user_email?: string | null;
  readonly store_id: number | null;
  readonly store: {
    readonly id: number;
    readonly name: string;
    readonly slug: string;
    readonly city: string;
    readonly state: string;
  } | null;
  readonly event_date: string | null;
  readonly guest_count: number | null;
  readonly message: string | null;
  readonly inquiry_status: EventInquiryStatus;
  readonly inquiry_status_display: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface CreateEventInquiryPayload {
  readonly event_type: EventInquiryType;
  readonly customer_name: string;
  readonly email: string;
  readonly phone_number: string;
  readonly store_id?: number | null;
  readonly event_date?: string | null;
  readonly guest_count?: number | null;
  readonly message?: string | null;
}

export interface ApiAdminOverview {
  readonly catalog: {
    readonly total_categories: number;
    readonly active_categories: number;
    readonly total_products: number;
    readonly active_products: number;
    readonly available_products: number;
    readonly out_of_stock_products: number;
    readonly low_stock_products: number;
    readonly total_stores: number;
    readonly active_stores: number;
  };
  readonly customers: {
    readonly total_customers: number;
    readonly active_customers: number;
  };
  readonly orders: {
    readonly total_orders: number;
    readonly paid_orders: number;
    readonly cod_orders: number;
    readonly razorpay_orders: number;
    readonly pending_orders: number;
    readonly confirmed_orders: number;
    readonly delivered_orders: number;
    readonly cancelled_orders: number;
    readonly paid_revenue: string;
    readonly cod_committed_total: string;
  };
  readonly engagement: {
    readonly active_coupons: number;
    readonly total_event_inquiries: number;
    readonly new_event_inquiries: number;
    readonly total_wishlists: number;
    readonly active_carts: number;
  };
  readonly recent_orders: readonly {
    readonly id: string;
    readonly order_number: string;
    readonly customer_email: string;
    readonly order_status: string;
    readonly payment_status: string;
    readonly payment_method: string;
    readonly total_amount: string;
    readonly created_at: string;
  }[];
  readonly recent_inquiries: readonly {
    readonly id: string;
    readonly customer_name: string;
    readonly email: string;
    readonly event_type: string;
    readonly inquiry_status: string;
    readonly event_date: string | null;
    readonly created_at: string;
  }[];
}

export interface ApiAdminProduct {
  readonly id: string;
  readonly external_id?: number | null;
  readonly name: string;
  readonly slug: string;
  readonly sku: string | null;
  readonly category: {
    readonly id: number;
    readonly name: string;
    readonly slug: string;
  };
  readonly price: string;
  readonly original_price: string | null;
  readonly stock_quantity: number | null;
  readonly is_available: boolean;
  readonly is_featured: boolean;
  readonly is_active: boolean;
  readonly delivery_estimate?: string;
  readonly image_url?: string | null;
  readonly image_count?: number;
  readonly created_at?: string | null;
}

export interface ApiAdminBulkPreviewRow {
  readonly row_number: number;
  readonly name: string;
  readonly sku: string;
  readonly category: string;
  readonly price: string;
  readonly original_price?: string;
  readonly stock: string;
  readonly is_featured: boolean;
  readonly is_valid: boolean;
  readonly errors: readonly string[];
  readonly exists_in_db: boolean;
}

export interface ApiAdminBulkPreviewResult {
  readonly filename: string;
  readonly total_rows: number;
  readonly valid_rows: number;
  readonly invalid_rows: number;
  readonly existing_sku_matches: number;
  readonly new_sku_count: number;
  readonly rows: readonly ApiAdminBulkPreviewRow[];
}

export interface ApiAdminBulkImportResult {
  readonly message: string;
  readonly created_count: number;
  readonly updated_count: number;
  readonly skipped_count: number;
  readonly errors: readonly { readonly row: number; readonly sku: string; readonly error: string }[];
}

export interface ApiAdminBulkImageResult {
  readonly total_files?: number;
  readonly matched_count: number;
  readonly created_count?: number;
  readonly unmatched_count: number;
  readonly rejected_count?: number;
  readonly matched?: readonly {
    readonly file: string;
    readonly product_id: string;
    readonly product_name: string;
    readonly sku: string | null;
    readonly image_url: string;
    readonly resolved_image_url?: string;
    readonly is_primary: boolean;
  }[];
  readonly unmatched?: readonly { readonly file: string; readonly reason: string }[];
  readonly rejected?: readonly { readonly file: string; readonly reason: string }[];
  readonly matched_files?: readonly { readonly filename: string; readonly product_sku: string }[];
  readonly unmatched_files?: readonly string[];
}

export interface ApiAdminCategory {
  readonly id: number;
  readonly name: string;
  readonly slug: string;
  readonly is_active: boolean;
  readonly product_count: number;
  readonly child_count?: number;
  readonly display_order?: number;
  readonly description?: string | null;
  readonly image_url?: string | null;
  readonly resolved_image_url?: string | null;
  readonly parent_id?: number | null;
  readonly parent_name?: string | null;
  readonly created_at?: string | null;
  readonly updated_at?: string | null;
}

export interface ApiAdminCustomer {
  readonly id: number;
  readonly email: string;
  readonly username: string;
  readonly first_name: string;
  readonly last_name: string;
  readonly role: string;
  readonly is_active: boolean;
  readonly date_joined: string;
  readonly order_count: number;
  readonly total_spent?: string;
  readonly phone?: string;
}

export interface ApiAdminCustomerDetail {
  readonly id: number;
  readonly email: string;
  readonly name: string;
  readonly phone?: string;
  readonly is_staff: boolean;
  readonly is_active: boolean;
  readonly date_joined: string | null;
  readonly order_count: number;
  readonly orders: readonly {
    readonly id: string;
    readonly order_number: string;
    readonly total_amount: string;
    readonly order_status: string;
    readonly payment_status: string;
    readonly item_count: number;
    readonly created_at: string;
  }[];
}

export interface ApiAdminCoupon {
  readonly id: string;
  readonly code: string;
  readonly description: string;
  readonly discount_type: 'percentage' | 'fixed';
  readonly discount_value: string;
  readonly minimum_cart_value: string;
  readonly maximum_discount_amount?: string | null;
  readonly starts_at?: string | null;
  readonly expires_at?: string | null;
  readonly max_total_uses?: number | null;
  readonly is_active: boolean;
  readonly created_at: string;
}

export interface ApiAdminStoreSettings {
  readonly store: {
    readonly id: number;
    readonly name: string;
    readonly slug: string;
    readonly address: string;
    readonly city: string;
    readonly state: string;
    readonly pincode: string;
    readonly phone_number: string;
    readonly email: string;
    readonly is_active: boolean;
  };
  readonly serviceable_pincodes: readonly {
    readonly id: string;
    readonly pincode: string;
    readonly is_active: boolean;
  }[];
}



import type {
  ApiAdminBulkImageResult,
  ApiAdminBulkImportResult,
  ApiAdminBulkPreviewResult,
  ApiAdminCategory,
  ApiAdminCoupon,
  ApiAdminCustomer,
  ApiAdminCustomerDetail,
  ApiAdminOverview,
  ApiAdminProduct,
  ApiAdminStoreSettings,
  ApiOrderDetail,
  ApiPaginatedResponse,
} from '@/types';
import { apiClient } from './client';

export const adminApi = {
  getOverview(): Promise<ApiAdminOverview> {
    return apiClient.get<ApiAdminOverview>('/admin/overview/');
  },

  listOrders(
    params: {
      page?: number;
      page_size?: number;
      status?: string;
      payment_status?: string;
      store_id?: number;
      q?: string;
    } = {},
  ): Promise<ApiPaginatedResponse<ApiOrderDetail>> {
    return apiClient.get<ApiPaginatedResponse<ApiOrderDetail>>('/orders/admin/', {
      query: params,
    });
  },

  getOrderDetail(orderId: string): Promise<ApiOrderDetail> {
    return apiClient.get<ApiOrderDetail>(`/orders/admin/${encodeURIComponent(orderId)}/`);
  },

  updateOrderStatus(
    orderId: string,
    orderStatus: string,
    note?: string,
  ): Promise<ApiOrderDetail> {
    return apiClient.patch<ApiOrderDetail>(
      `/orders/admin/${encodeURIComponent(orderId)}/status/`,
      { order_status: orderStatus, note },
    );
  },

  listProducts(
    params: {
      page?: number;
      page_size?: number;
      search?: string;
      category?: string;
      stock_status?: string;
      is_active?: boolean;
    } = {},
  ): Promise<{
    count: number;
    total_pages: number;
    page: number;
    page_size: number;
    low_stock_count: number;
    results: readonly ApiAdminProduct[];
  }> {
    return apiClient.get('/admin/products/', { query: params });
  },

  createProduct(payload: Record<string, unknown>): Promise<{ message: string; product: ApiAdminProduct }> {
    return apiClient.post('/admin/products/', payload);
  },

  getProduct(id: string): Promise<ApiAdminProduct> {
    return apiClient.get(`/admin/products/${encodeURIComponent(id)}/`);
  },

  updateProduct(
    id: string,
    payload: Record<string, unknown>,
  ): Promise<{ message: string; product: ApiAdminProduct }> {
    return apiClient.patch(`/admin/products/${encodeURIComponent(id)}/`, payload);
  },

  deleteProduct(id: string): Promise<{ success?: boolean; message: string; product_id?: string }> {
    return apiClient.delete(`/admin/products/${encodeURIComponent(id)}/`);
  },

  previewBulkUpload(file: File): Promise<ApiAdminBulkPreviewResult> {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<ApiAdminBulkPreviewResult>('/admin/products/bulk-preview/', formData);
  },

  importBulkProducts(file: File, updateExisting: boolean = true): Promise<ApiAdminBulkImportResult> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('update_existing', updateExisting ? 'true' : 'false');
    return apiClient.post<ApiAdminBulkImportResult>('/admin/products/bulk-import/', formData);
  },

  uploadBulkImages(files: readonly File[]): Promise<ApiAdminBulkImageResult> {
    const formData = new FormData();
    for (const file of files) {
      formData.append('images', file);
    }
    return apiClient.post<ApiAdminBulkImageResult>('/admin/products/bulk-images/', formData);
  },

  listCategories(params: { search?: string; is_active?: boolean } = {}): Promise<{ count: number; results: readonly ApiAdminCategory[] }> {
    return apiClient.get('/admin/categories/', { query: params });
  },

  getCategory(id: number): Promise<ApiAdminCategory> {
    return apiClient.get<ApiAdminCategory>(`/admin/categories/${encodeURIComponent(id)}/`);
  },

  createCategory(payload: {
    name: string;
    slug?: string;
    description?: string;
    image_url?: string | null;
    is_active?: boolean;
    display_order?: number;
    parent_id?: number | null;
  } | string, slug?: string): Promise<{ message: string; category: ApiAdminCategory }> {
    const body = typeof payload === 'string' ? { name: payload, slug } : payload;
    return apiClient.post('/admin/categories/', body);
  },

  updateCategory(
    id: number,
    payload: Partial<{
      name: string;
      slug: string;
      description: string | null;
      image_url: string | null;
      is_active: boolean;
      display_order: number;
      parent_id: number | null;
    }>,
  ): Promise<{ message: string; category: ApiAdminCategory }> {
    return apiClient.patch(`/admin/categories/${encodeURIComponent(id)}/`, payload);
  },

  deleteCategory(id: number): Promise<{ success: boolean; message: string }> {
    return apiClient.delete(`/admin/categories/${encodeURIComponent(id)}/`);
  },

  reassignCategoryProducts(
    sourceCategoryId: number,
    targetCategoryId: number,
  ): Promise<{
    success: boolean;
    message: string;
    reassigned_count: number;
    source_category_id: number;
    target_category_id: number;
  }> {
    return apiClient.post(`/admin/categories/${encodeURIComponent(sourceCategoryId)}/reassign-products/`, {
      target_category_id: targetCategoryId,
    });
  },

  uploadCategoryImage(file: File): Promise<{
    success: boolean;
    message: string;
    image_url: string;
    resolved_image_url?: string;
  }> {
    const formData = new FormData();
    formData.append('image', file);
    return apiClient.post('/admin/categories/upload-image/', formData);
  },

  listCustomers(params: { page?: number; page_size?: number; search?: string } = {}): Promise<{
    count: number;
    total_pages: number;
    page: number;
    results: readonly ApiAdminCustomer[];
  }> {
    return apiClient.get('/admin/customers/', { query: params });
  },

  getCustomerDetail(id: number | string): Promise<ApiAdminCustomerDetail> {
    return apiClient.get<ApiAdminCustomerDetail>(`/admin/customers/${encodeURIComponent(id)}/`);
  },

  listCoupons(params: { search?: string; is_active?: boolean } = {}): Promise<{
    count: number;
    results: readonly ApiAdminCoupon[];
  }> {
    return apiClient.get('/admin/coupons/', { query: params });
  },

  createCoupon(payload: {
    code: string;
    description?: string;
    discount_type: 'percentage' | 'fixed';
    discount_value: string | number;
    minimum_cart_value?: string | number;
    expires_at?: string;
    max_total_uses?: number;
    is_active?: boolean;
  }): Promise<{ message: string; coupon: ApiAdminCoupon }> {
    return apiClient.post('/admin/coupons/', payload);
  },

  updateCoupon(
    id: string,
    payload: Record<string, unknown>,
  ): Promise<{ message: string; is_active?: boolean }> {
    return apiClient.patch(`/admin/coupons/${encodeURIComponent(id)}/`, payload);
  },

  deleteCoupon(id: string): Promise<{ message: string }> {
    return apiClient.delete(`/admin/coupons/${encodeURIComponent(id)}/`);
  },

  getStoreSettings(): Promise<ApiAdminStoreSettings> {
    return apiClient.get<ApiAdminStoreSettings>('/admin/store-settings/');
  },

  updateStoreSettings(payload: Record<string, unknown>): Promise<{
    message: string;
    store: ApiAdminStoreSettings['store'];
  }> {
    return apiClient.patch('/admin/store-settings/', payload);
  },

  addStorePincode(pincode: string): Promise<{ message: string }> {
    return apiClient.post('/admin/store-settings/pincodes/', { pincode });
  },

  removeStorePincode(pincode: string): Promise<{ message: string }> {
    return apiClient.delete(`/admin/store-settings/pincodes/${encodeURIComponent(pincode)}/`);
  },

  getTemplateDownloadUrl(format: 'csv' | 'xlsx'): string {
    return `/templates/chococandy_product_upload_template.${format}`;
  },
};

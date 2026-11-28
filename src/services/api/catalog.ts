import type {
  ApiCategory,
  ApiPaginatedResponse,
  ApiProductDetail,
  ApiProductImage,
  ApiProductListItem,
  Category,
  Product,
  ProductImage,
} from '@/types';
import { apiClient } from './client';
import {
  extractFilenameFromPath,
  isValidWebMediaUrl,
  parseDecimal,
  resolveMediaUrl,
  stableNumericIdFromUuid,
} from './mediaUrl';

export interface CatalogProductQuery {
  readonly page?: number;
  readonly page_size?: number;
  readonly search?: string;
  readonly q?: string;
  readonly category_id?: number;
  readonly category?: number | string;
  readonly min_price?: number | string;
  readonly max_price?: number | string;
  readonly is_available?: boolean;
  readonly is_featured?: boolean;
  readonly ordering?: string;
}

export interface PaginatedCatalogProducts {
  readonly count: number;
  readonly totalPages: number;
  readonly page: number;
  readonly pageSize: number;
  readonly next: string | null;
  readonly previous: string | null;
  readonly results: readonly Product[];
}

export function mapApiCategory(category: ApiCategory): Category {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    itemCount: category.product_count ?? 0,
    imagePath: resolveMediaUrl(category.image_url, category.resolved_image_url),
    originalImageUrl: category.resolved_image_url ?? category.image_url ?? null,
  };
}

export function mapApiProductImage(
  image: ApiProductImage,
  fallbackAlt: string,
): ProductImage {
  const localPath = resolveMediaUrl(image.image_url, image.resolved_image_url);
  const originalUrl = image.resolved_image_url ?? image.image_url ?? '';
  return {
    id: image.id,
    filename: extractFilenameFromPath(localPath ?? originalUrl),
    originalUrl,
    localPath,
    alt: image.alt_text?.trim() || fallbackAlt,
  };
}

function splitDescriptionBullets(description: string | null): readonly string[] | null {
  if (!description || !description.trim()) {
    return null;
  }
  const lines = description
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : null;
}

function extractBaseStem(url: string): string {
  const clean = url.trim().split('?')[0].split('#')[0];
  const filename = clean.split('/').pop() || '';
  const match = filename.match(/^(.+)_[0-9a-f]{8}\.[a-z0-9]+$/i);
  return match ? match[1].toLowerCase() : filename.toLowerCase();
}

export function mapApiProduct(item: ApiProductListItem | ApiProductDetail): Product {
  // Collect candidate images: primary image first, then additional images
  const candidateImages: ApiProductImage[] = [];
  if (item.primary_image) {
    candidateImages.push(item.primary_image);
  }
  if ('images' in item && Array.isArray(item.images)) {
    candidateImages.push(...item.images);
  }

  // Filter out null/empty/invalid image entries and deduplicate by normalized URL and stem
  const seenUrls = new Set<string>();
  const seenStems = new Set<string>();
  const images: ProductImage[] = [];

  for (const rawImg of candidateImages) {
    if (!rawImg || typeof rawImg !== 'object') {
      continue;
    }
    const rawUrl = (rawImg.resolved_image_url || rawImg.image_url || '').trim();
    if (!rawUrl || !isValidWebMediaUrl(rawUrl)) {
      continue;
    }

    const mapped = mapApiProductImage(rawImg, item.name);
    if (!mapped.localPath && !isValidWebMediaUrl(mapped.originalUrl)) {
      continue;
    }
    const normalizedKey = (mapped.localPath || mapped.originalUrl || '').trim().toLowerCase();
    const stem = extractBaseStem(normalizedKey);
    if (!normalizedKey || seenUrls.has(normalizedKey) || seenStems.has(stem)) {
      continue;
    }

    seenUrls.add(normalizedKey);
    seenStems.add(stem);
    images.push(mapped);
  }

  const price = parseDecimal(item.price, 0);
  const originalPrice =
    item.original_price !== null && item.original_price !== undefined
      ? parseDecimal(item.original_price, 0)
      : null;
  const inStock =
    Boolean(item.is_available) &&
    (item.stock_quantity === null || item.stock_quantity === undefined || item.stock_quantity > 0);
  const description = 'description' in item ? item.description : null;
  const shortDescription = 'short_description' in item ? item.short_description : null;

  return {
    id: item.external_id ?? stableNumericIdFromUuid(item.id),
    backendId: item.id,
    slug: item.slug,
    sku: item.sku ?? null,
    name: item.name,
    categoryId: item.category?.id ?? 0,
    categorySlug: item.category?.slug ?? null,
    categoryName: item.category?.name ?? 'Decor & Celebration',
    price,
    originalPrice,
    discountPercent: item.discount_percent ?? null,
    inStock,
    stock: item.stock_quantity ?? null,
    shortDescription,
    description,
    descriptionBullets: splitDescriptionBullets(description),
    deliveryEstimate: item.delivery_estimate ?? null,
    images,
    ratingAverage:
      item.rating_average !== null && item.rating_average !== undefined
        ? parseDecimal(item.rating_average, 0)
        : null,
    reviewCount: item.rating_count ?? 0,
    isFeatured: Boolean(item.is_featured),
    specifications:
      'specifications' in item && Array.isArray(item.specifications)
        ? item.specifications.map((spec) => ({
            id: spec.id,
            name: spec.name,
            value: spec.value,
            displayOrder: spec.display_order,
          }))
        : undefined,
  };
}

function mapPaginatedProducts(
  payload: ApiPaginatedResponse<ApiProductListItem>,
): PaginatedCatalogProducts {
  return {
    count: payload.count,
    totalPages: payload.total_pages,
    page: payload.page,
    pageSize: payload.page_size,
    next: payload.next,
    previous: payload.previous,
    results: payload.results.map(mapApiProduct),
  };
}

function buildProductQuery(query: CatalogProductQuery = {}) {
  return {
    page: query.page,
    page_size: query.page_size,
    search: query.search?.trim() || undefined,
    q: query.q?.trim() || undefined,
    category_id: query.category_id,
    category: query.category,
    min_price:
      query.min_price !== undefined && String(query.min_price).trim() !== ''
        ? query.min_price
        : undefined,
    max_price:
      query.max_price !== undefined && String(query.max_price).trim() !== ''
        ? query.max_price
        : undefined,
    is_available: query.is_available,
    is_featured: query.is_featured,
    ordering: query.ordering || undefined,
  };
}

export const catalogApi = {
  async listCategories(params: { parent?: string | number | null } = {}): Promise<readonly Category[]> {
    const response = await apiClient.get<{
      readonly count: number;
      readonly results: readonly ApiCategory[];
    }>('/categories/', {
      query: {
        parent: params.parent ?? undefined,
      },
    });
    return response.results.map(mapApiCategory);
  },

  async getCategoryDetail(slug: string): Promise<ApiCategory> {
    return apiClient.get<ApiCategory>(`/categories/${encodeURIComponent(slug)}/`);
  },

  async listCategoryProducts(
    slug: string,
    query: CatalogProductQuery = {},
  ): Promise<PaginatedCatalogProducts> {
    const response = await apiClient.get<ApiPaginatedResponse<ApiProductListItem>>(
      `/categories/${encodeURIComponent(slug)}/products/`,
      { query: buildProductQuery(query) },
    );
    return mapPaginatedProducts(response);
  },

  async listProducts(query: CatalogProductQuery = {}): Promise<PaginatedCatalogProducts> {
    const response = await apiClient.get<ApiPaginatedResponse<ApiProductListItem>>('/products/', {
      query: buildProductQuery(query),
    });
    return mapPaginatedProducts(response);
  },

  async searchProducts(
    searchText: string,
    query: CatalogProductQuery = {},
  ): Promise<PaginatedCatalogProducts> {
    const response = await apiClient.get<ApiPaginatedResponse<ApiProductListItem>>(
      '/products/search/',
      {
        query: buildProductQuery({
          ...query,
          q: searchText,
        }),
      },
    );
    return mapPaginatedProducts(response);
  },

  async getProductDetail(identifier: string | number): Promise<Product> {
    const response = await apiClient.get<ApiProductDetail>(
      `/products/${encodeURIComponent(String(identifier))}/`,
    );
    return mapApiProduct(response);
  },
};

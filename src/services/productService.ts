import {
  CATEGORIES,
  HOME_FEATURED_CATEGORY_IDS,
  MOBILE_FEATURED_CATEGORY_IDS,
  PRODUCTS,
} from '@/data';
import type { CatalogFilterParams, Category, Product } from '@/types';

export interface CatalogCoverageSummary {
  readonly totalCategories: number;
  readonly categoriesWithImageUrl: number;
  readonly totalProducts: number;
  readonly inStockProducts: number;
  readonly outOfStockProducts: number;
  readonly productsWithNumericId: number;
  readonly productsWithFullDetail: number;
  readonly featuredProducts: number;
}

/** Pure catalog query service backed by REA-verified seed data. */
export const productService = {
  getAllCategories(): readonly Category[] {
    return CATEGORIES;
  },

  getCategoryById(categoryId: number): Category | undefined {
    return CATEGORIES.find((category) => category.id === categoryId);
  },

  getHomeCategories(isMobile = false): readonly Category[] {
    const ids = isMobile ? MOBILE_FEATURED_CATEGORY_IDS : HOME_FEATURED_CATEGORY_IDS;
    const byId = new Map(CATEGORIES.map((category) => [category.id, category]));
    return ids.map((id) => byId.get(id)).filter((item): item is Category => item !== undefined);
  },

  getAllProducts(): readonly Product[] {
    return PRODUCTS;
  },

  getFeaturedProducts(): readonly Product[] {
    return PRODUCTS.filter((product) => product.isFeatured);
  },

  filterProducts(params: CatalogFilterParams = {}): readonly Product[] {
    const query = params.search?.trim().toLowerCase() ?? '';
    return PRODUCTS.filter((product) => {
      if (params.featuredOnly && !product.isFeatured) {
        return false;
      }
      if (params.categoryId !== undefined && product.categoryId !== params.categoryId) {
        return false;
      }
      if (query.length > 0) {
        const haystacks = [
          product.name,
          product.categoryName,
          product.slug,
          product.sku ?? '',
        ];
        return haystacks.some((field) => field.toLowerCase().includes(query));
      }
      return true;
    });
  },

  getProductBySlug(slug: string): Product | undefined {
    return PRODUCTS.find((product) => product.slug === slug);
  },

  getProductById(productId: number): Product | undefined {
    return PRODUCTS.find((product) => product.id === productId);
  },

  getCoverageSummary(): CatalogCoverageSummary {
    return {
      totalCategories: CATEGORIES.length,
      categoriesWithImageUrl: CATEGORIES.filter((c) => c.originalImageUrl !== null).length,
      totalProducts: PRODUCTS.length,
      inStockProducts: PRODUCTS.filter((p) => p.inStock).length,
      outOfStockProducts: PRODUCTS.filter((p) => !p.inStock).length,
      productsWithNumericId: PRODUCTS.filter((p) => p.id !== null).length,
      productsWithFullDetail: PRODUCTS.filter((p) => p.shortDescription !== null).length,
      featuredProducts: PRODUCTS.filter((p) => p.isFeatured).length,
    };
  },
};
